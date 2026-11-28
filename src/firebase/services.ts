import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import { QueryCache } from '../utils/performance';
import type {
  Achievement,
  AdminRoleRecord,
  ApplicationStatus,
  ApplicationTracker,
  AttendanceRecord,
  BloodDonorPledge,
  CertificateRecord,
  CertificateTemplate,
  CertificateVerification,
  ContactMessage,
  EventRegistration,
  GalleryAlbum,
  GalleryItem,
  NssActivity,
  NssEvent,
  NssNotice,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
  TeamMember,
  VolunteerApplication,
  VolunteerNotification,
  VolunteerProfile,
} from '../types/nss';
import {
  computeInitials,
  formatCertificateId,
  formatVolunteerId,
  generateApplicationReference,
  toPublicCertificateVerification,
  type BloodDonorInput,
  type VolunteerApplicationInput,
} from '../utils/validation';
import {
  evaluateSpamSubmission,
  RATE_LIMIT_POLICIES,
  SlidingWindowRateLimiter,
  type RateLimitAction,
} from '../utils/security';

const clientFallbackLimiter = new SlidingWindowRateLimiter();
const PUBLIC_CACHE_TTL_MS = 120_000;
const publicQueryCache = new QueryCache(64);

export function invalidatePublicCache(prefix?: string): void {
  publicQueryCache.invalidate(prefix);
}

export interface SubmissionSecurityOptions {
  honeypot?: string;
  formLoadedAt?: number;
}

async function verifySubmissionSecurity(
  action: RateLimitAction,
  options?: SubmissionSecurityOptions
): Promise<void> {
  const isFormSubmission = action === 'register' || action === 'blood_donor' || action === 'contact';
  if (isFormSubmission) {
    const spamCheck = evaluateSpamSubmission({
      honeypot: options?.honeypot,
      formLoadedAt: options?.formLoadedAt,
    });
    if (!spamCheck.ok) {
      throw new Error(spamCheck.reason || 'Submission blocked by spam protection.');
    }
  }

  try {
    const response = await fetch('/api/security/check-submission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        honeypot: options?.honeypot ?? '',
        formLoadedAt: options?.formLoadedAt,
      }),
    });

    if (!response.ok) {
      let message = 'Too many requests. Please wait a moment and try again.';
      try {
        const body = (await response.json()) as { error?: string };
        if (body?.error) message = body.error;
      } catch {
        // Use fallback error message
      }
      if (response.status === 429 || response.status === 400) {
        throw new Error(message);
      }
    } else {
      return;
    }
  } catch (err) {
    // Re-throw explicit rate-limit / anti-spam rejections
    if (err instanceof Error && (err.message.includes('Too many requests') || err.message.includes('blocked') || err.message.includes('moment to review'))) {
      throw err;
    }
    // Fallback to client-side sliding window if backend route is unreachable in static mode
    const policy = RATE_LIMIT_POLICIES[action];
    const decision = clientFallbackLimiter.checkAndRecord(`client:${action}`, policy.maxRequests, policy.windowMs);
    if (!decision.allowed) {
      throw new Error(`Too many requests. Please wait ${decision.retryAfterSeconds} seconds before trying again.`);
    }
  }
}

function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// ---------- SITE CONTENT & DEFAULTS (ZERO INVENTED STATS OR FAKE PEOPLE) ----------

export const DEFAULT_STATISTICS: SiteStatistics = {
  totalVolunteers: 0,
  totalActivities: 0,
  totalEvents: 0,
  communityOutreachInitiatives: 0,
  bloodDonationInitiatives: 0,
};

export const DEFAULT_CONTACT_INFO: SiteContactInfo = {
  institutionName: 'Government Engineering College Godda',
  institutionNameHi: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा',
  address: 'Godda, Jharkhand, India',
  addressHi: 'गोड्डा, झारखंड, भारत',
  officialEmail: '',
  contactPhone: '',
  officeHours: '',
  officeHoursHi: '',
  latitude: 24.8286,
  longitude: 87.2135,
  socialLinks: {},
};

export const DEFAULT_SETTINGS: SiteSettings = {
  announcementText: '',
  announcementTextHi: '',
  announcementLink: '/notices',
  announcementActive: false,
  officialLogoUrl: '',
  collegeSealUrl: '',
};

export const DEFAULT_LEGAL_CONTENT: SiteLegalContent = {
  privacyPolicy: [
    'NSS Government Engineering College Godda respects student, volunteer, and blood donor privacy. Personal information collected during volunteer registration, event participation, voluntary blood donation pledges, and contact inquiries is used strictly for official NSS unit administration, community service coordination, and verifiable certification.',
    'Confidential records—including student registration numbers, college roll numbers, personal mobile numbers, residential addresses, private volunteer profiles, admin role registries, and blood donor contact details—are restricted to authenticated NSS Programme Officers and Unit Administrators and are never exposed publicly.',
    'Public certificate verification and application status tracking expose only minimal non-personal verification fields (certificate ID, validity status, recipient name, event name, issue date, and issuing organisation; or application initials and review status).',
    'Bulk data exports containing volunteer contact details or blood donor pledges are restricted strictly to authorized Unit Admins and Super Admins. Campus mapping features integrate Google Maps Platform and are subject to the Google Privacy Policy and Google Maps End User Terms.',
  ].join('\n\n'),
  privacyPolicyHi: [
    'एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा विद्यार्थियों, स्वयंसेवकों और रक्तदाताओं की गोपनीयता का पूर्ण सम्मान करता है। स्वयंसेवक पंजीकरण, कार्यक्रम सहभागिता, स्वैच्छिक रक्तदान संकल्प और संपर्क संदेशों के माध्यम से एकत्र की गई व्यक्तिगत जानकारी का उपयोग केवल आधिकारिक एनएसएस इकाई प्रशासन, सामुदायिक सेवा समन्वय और सत्यापन योग्य प्रमाणपत्र जारी करने के लिए किया जाता है।',
    'गोपनीय अभिलेख—जिनमें विद्यार्थी पंजीकरण संख्या, रोल नंबर, व्यक्तिगत मोबाइल नंबर, आवासीय पता, निजी स्वयंसेवक प्रोफ़ाइल, प्रशासनिक विवरण और रक्तदाता संपर्क जानकारी शामिल हैं—केवल अधिकृत एनएसएस कार्यक्रम अधिकारियों और इकाई प्रशासकों के लिए सुरक्षित हैं और कभी भी सार्वजनिक रूप से प्रदर्शित नहीं किए जाते हैं।',
    'सार्वजनिक प्रमाणपत्र सत्यापन एवं आवेदन स्थिति ट्रैकिंग केवल न्यूनतम गैर-संवेदनशील सत्यापन विवरण प्रदर्शित करती है।',
    'संवेदनशील डेटा का निर्यात केवल अधिकृत यूनिट एडमिन और सुपर एडमिन तक सीमित है। परिसर मानचित्र सुविधा Google Maps Platform का उपयोग करती है और Google गोपनीयता नीति के अधीन है।',
  ].join('\n\n'),
  termsConditions: [
    'This digital platform serves as the official operational portal for the National Service Scheme (NSS) unit at Government Engineering College Godda, Jharkhand. Students and volunteers must submit accurate academic and personal details and uphold institutional discipline during all campus and community outreach activities.',
    'Event attendance records, verified service hours, and NSS certificates are issued exclusively by authorized NSS Programme Officers and Unit Administrators. Any attempt to tamper with verification records, automate spam submissions, or impersonate another student results in immediate suspension or certificate revocation.',
    'Voluntary blood donor registrations represent an expression of willingness to be contacted during camps or emergencies and do not serve as medical eligibility clearance; final donor screening is conducted strictly by licensed medical professionals.',
  ].join('\n\n'),
  termsConditionsHi: [
    'यह डिजिटल प्लेटफ़ॉर्म राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड की राष्ट्रीय सेवा योजना (एनएसएस) इकाई का आधिकारिक संचालन पोर्टल है। विद्यार्थियों और स्वयंसेवकों को सटीक शैक्षणिक एवं व्यक्तिगत विवरण प्रदान करना तथा सभी सामुदायिक गतिविधियों में अनुशासन बनाए रखना आवश्यक है।',
    'कार्यक्रम उपस्थिति, सेवा घंटे और एनएसएस प्रमाणपत्र केवल अधिकृत एनएसएस कार्यक्रम अधिकारियों और इकाई प्रशासकों द्वारा जारी किए जाते हैं। प्रमाणपत्र अभिलेखों से छेड़छाड़, स्पैम सबमिशन या गलत पहचान का प्रयास करने पर तत्काल निलंबन या प्रमाणपत्र निरस्तीकरण किया जाएगा।',
    'स्वैच्छिक रक्तदाता पंजीकरण केवल संपर्क किए जाने की सहमति दर्शाता है और यह चिकित्सा पात्रता प्रमाण नहीं है; अंतिम चिकित्सा जाँच केवल लाइसेंस प्राप्त चिकित्सकों द्वारा की जाती है।',
  ].join('\n\n'),
  lastUpdated: '2026-11-27',
};

export async function getSiteContentDoc<T>(docKey: string, fallback: T): Promise<T> {
  try {
    return await publicQueryCache.getOrFetch(`siteContent:${docKey}`, PUBLIC_CACHE_TTL_MS, async () => {
      const snap = await getDoc(doc(db, 'siteContent', docKey));
      if (snap.exists()) {
        const raw = snap.data();
        return { ...fallback, ...(raw.data as Partial<T>) };
      }
      return fallback;
    });
  } catch (err) {
    console.warn(`Could not load siteContent/${docKey}:`, err);
    return fallback;
  }
}

export async function saveSiteContentDoc<T extends Record<string, unknown>>(
  docKey: string,
  data: T,
  updatedByUid: string
): Promise<void> {
  const path = `siteContent/${docKey}`;
  try {
    await setDoc(doc(db, 'siteContent', docKey), {
      sectionKey: docKey,
      data,
      updatedBy: updatedByUid,
      updatedAt: serverTimestamp(),
    });
    invalidatePublicCache(`siteContent:${docKey}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- PUBLIC READS (BOUNDED + CACHED) ----------

export async function fetchPublishedActivities(maxResults = 100): Promise<NssActivity[]> {
  try {
    return await publicQueryCache.getOrFetch(`activities:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'activities'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NssActivity, 'id'>) }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'activities');
  }
}

export async function fetchActivityById(id: string): Promise<NssActivity | null> {
  try {
    return await publicQueryCache.getOrFetch(`activity:${id}`, PUBLIC_CACHE_TTL_MS, async () => {
      const snap = await getDoc(doc(db, 'activities', id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...(snap.data() as Omit<NssActivity, 'id'>) };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `activities/${id}`);
  }
}

export async function fetchPublishedEvents(maxResults = 100): Promise<NssEvent[]> {
  try {
    return await publicQueryCache.getOrFetch(`events:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'events'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NssEvent, 'id'>) }))
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'events');
  }
}

export async function fetchPublishedNotices(maxResults = 100): Promise<NssNotice[]> {
  try {
    return await publicQueryCache.getOrFetch(`notices:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'notices'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NssNotice, 'id'>) }))
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return (b.date || '').localeCompare(a.date || '');
        });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notices');
  }
}

export async function fetchPublishedAlbums(maxResults = 60): Promise<GalleryAlbum[]> {
  try {
    return await publicQueryCache.getOrFetch(`galleryAlbums:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'galleryAlbums'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryAlbum, 'id'>) }))
        .sort((a, b) => (b.eventDate || '').localeCompare(a.eventDate || ''));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'galleryAlbums');
  }
}

export async function fetchPublishedGalleryItems(maxResults = 180): Promise<GalleryItem[]> {
  try {
    return await publicQueryCache.getOrFetch(`galleryItems:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'galleryItems'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'galleryItems');
  }
}

export async function fetchPublishedAchievements(maxResults = 60): Promise<Achievement[]> {
  try {
    return await publicQueryCache.getOrFetch(`achievements:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'achievements'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, 'id'>) }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'achievements');
  }
}

export async function fetchPublishedTeam(maxResults = 100): Promise<TeamMember[]> {
  try {
    return await publicQueryCache.getOrFetch(`teamMembers:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
      const q = query(
        collection(db, 'teamMembers'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) }))
        .sort((a, b) => a.displayOrder - b.displayOrder);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teamMembers');
  }
}

// ---------- VOLUNTEER REGISTRATION & TRACKING ----------

export async function submitVolunteerApplication(
  input: VolunteerApplicationInput,
  applicantUid?: string,
  security?: SubmissionSecurityOptions
): Promise<string> {
  await verifySubmissionSecurity('register', security);

  const year = new Date().getFullYear();
  const referenceNumber = generateApplicationReference(year);
  const appId = makeId('app');
  const todayStr = new Date().toISOString().slice(0, 10);

  const batch = writeBatch(db);
  const appRef = doc(db, 'volunteerApplications', appId);
  const trackerRef = doc(db, 'applicationTrackers', referenceNumber);

  batch.set(appRef, {
    referenceNumber,
    applicantUid: applicantUid ?? '',
    fullName: input.fullName.trim(),
    studentRegNo: input.studentRegNo.trim(),
    rollNo: input.rollNo.trim(),
    department: input.department.trim(),
    semester: input.semester.trim(),
    academicBatch: input.academicBatch.trim(),
    mobile: input.mobile.trim(),
    email: input.email.trim().toLowerCase(),
    address: input.address.trim(),
    areasOfInterest: input.areasOfInterest,
    previousExperience: (input.previousExperience ?? '').trim(),
    motivation: input.motivation.trim(),
    profilePictureUrl: (input.profilePictureUrl ?? '').trim(),
    consentAccepted: true,
    status: 'Pending',
    reviewNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(trackerRef, {
    referenceNumber,
    applicantInitials: computeInitials(input.fullName),
    department: input.department.trim(),
    status: 'Pending',
    reviewNote: 'Application received and queued for unit verification.',
    submittedDate: todayStr,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return referenceNumber;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `volunteerApplications/${appId}`);
  }
}

export async function trackApplicationByRef(refNo: string): Promise<ApplicationTracker | null> {
  const cleaned = refNo.trim().toUpperCase();
  if (!cleaned || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  await verifySubmissionSecurity('track_application');
  try {
    const snap = await getDoc(doc(db, 'applicationTrackers', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as ApplicationTracker;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `applicationTrackers/${cleaned}`);
  }
}

// ---------- BLOOD DONATION & CONTACT ----------

export async function submitBloodDonorPledge(
  input: BloodDonorInput,
  security?: SubmissionSecurityOptions
): Promise<void> {
  await verifySubmissionSecurity('blood_donor', security);
  const donorId = makeId('donor');
  try {
    await setDoc(doc(db, 'bloodDonors', donorId), {
      name: input.name.trim(),
      age: Number(input.age),
      bloodGroup: input.bloodGroup,
      contactNumber: input.contactNumber.trim(),
      email: input.email.trim().toLowerCase(),
      location: input.location.trim(),
      availability: input.availability.trim(),
      consentToContact: true,
      medicalDisclaimerAccepted: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `bloodDonors/${donorId}`);
  }
}

export async function submitContactMessage(
  input: {
    name: string;
    email: string;
    subject: string;
    message: string;
  },
  security?: SubmissionSecurityOptions
): Promise<void> {
  await verifySubmissionSecurity('contact', security);
  const messageId = makeId('msg');
  try {
    await setDoc(doc(db, 'contactMessages', messageId), {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      subject: input.subject.trim(),
      message: input.message.trim(),
      status: 'Unread',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contactMessages/${messageId}`);
  }
}

// ---------- PUBLIC CERTIFICATE VERIFICATION ----------

export async function verifyCertificateById(certId: string): Promise<CertificateVerification | null> {
  const cleaned = certId.trim().toUpperCase();
  if (!cleaned || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  await verifySubmissionSecurity('verify_certificate');
  try {
    const snap = await getDoc(doc(db, 'certificateVerifications', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as CertificateVerification;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `certificateVerifications/${cleaned}`);
  }
}

// ---------- VOLUNTEER PORTAL OPERATIONS ----------

export async function fetchVolunteerPortalData(uid: string): Promise<{
  registrations: EventRegistration[];
  attendance: AttendanceRecord[];
  certificates: CertificateRecord[];
  notifications: VolunteerNotification[];
}> {
  try {
    const [regSnap, attSnap, certSnap, personalNotifSnap, allNotifSnap] = await Promise.all([
      getDocs(query(collection(db, 'eventRegistrations'), where('uid', '==', uid))),
      getDocs(query(collection(db, 'attendance'), where('uid', '==', uid))),
      getDocs(query(collection(db, 'certificates'), where('uid', '==', uid))),
      getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', uid))),
      getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', 'ALL'))),
    ]);

    const notifications = [...personalNotifSnap.docs, ...allNotifSnap.docs]
      .map((d) => ({ id: d.id, ...(d.data() as Omit<VolunteerNotification, 'id'>) }))
      .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx);

    return {
      registrations: regSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRegistration, 'id'>) })),
      attendance: attSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })),
      certificates: certSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateRecord, 'id'>) })),
      notifications,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `volunteer_portal/${uid}`);
  }
}

export async function registerForEvent(params: {
  event: NssEvent;
  uid: string;
  email: string;
  displayName: string;
  volunteerProfile: VolunteerProfile | null;
}): Promise<void> {
  if (params.event.registrationStatus !== 'Open' || params.event.category === 'Completed') {
    throw new Error('Registration is closed for this event.');
  }
  const regId = `${params.event.id}_${params.uid}`;
  const ref = doc(db, 'eventRegistrations', regId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      if (existing.data().status === 'Registered') {
        throw new Error('You are already registered for this event.');
      }
      await updateDoc(ref, {
        status: 'Registered',
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await setDoc(ref, {
      eventId: params.event.id,
      eventTitle: params.event.title,
      uid: params.uid,
      volunteerId: params.volunteerProfile?.volunteerId ?? '',
      volunteerName: params.volunteerProfile?.fullName ?? params.displayName,
      department: params.volunteerProfile?.department ?? '',
      email: params.email,
      status: 'Registered',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already registered') || err.message.includes('Registration is closed'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `eventRegistrations/${regId}`);
  }
}

export async function cancelEventRegistration(eventId: string, uid: string): Promise<void> {
  const regId = `${eventId}_${uid}`;
  try {
    await updateDoc(doc(db, 'eventRegistrations', regId), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `eventRegistrations/${regId}`);
  }
}

export async function updateOwnVolunteerProfile(
  volunteerDocId: string,
  updates: {
    mobile: string;
    address: string;
    semester: string;
    photoUrl: string;
    areasOfInterest: string[];
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'volunteers', volunteerDocId), {
      mobile: updates.mobile.trim(),
      address: updates.address.trim(),
      semester: updates.semester.trim(),
      photoUrl: updates.photoUrl.trim(),
      areasOfInterest: updates.areasOfInterest,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteers/${volunteerDocId}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

// ---------- ADMIN / PROGRAMME OFFICER OPERATIONS ----------

export async function fetchAllAdminCollections(): Promise<{
  applications: VolunteerApplication[];
  volunteers: VolunteerProfile[];
  events: NssEvent[];
  registrations: EventRegistration[];
  attendance: AttendanceRecord[];
  activities: NssActivity[];
  albums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  notices: NssNotice[];
  achievements: Achievement[];
  team: TeamMember[];
  templates: CertificateTemplate[];
  certificates: CertificateRecord[];
  bloodDonors: BloodDonorPledge[];
  messages: ContactMessage[];
  admins: AdminRoleRecord[];
}> {
  try {
    const [
      appSnap,
      volSnap,
      evtSnap,
      regSnap,
      attSnap,
      actSnap,
      albSnap,
      itemSnap,
      notSnap,
      achSnap,
      teamSnap,
      tplSnap,
      certSnap,
      donorSnap,
      msgSnap,
      adminSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'volunteerApplications')),
      getDocs(collection(db, 'volunteers')),
      getDocs(collection(db, 'events')),
      getDocs(collection(db, 'eventRegistrations')),
      getDocs(collection(db, 'attendance')),
      getDocs(collection(db, 'activities')),
      getDocs(collection(db, 'galleryAlbums')),
      getDocs(collection(db, 'galleryItems')),
      getDocs(collection(db, 'notices')),
      getDocs(collection(db, 'achievements')),
      getDocs(collection(db, 'teamMembers')),
      getDocs(collection(db, 'certificateTemplates')),
      getDocs(collection(db, 'certificates')),
      getDocs(collection(db, 'bloodDonors')),
      getDocs(collection(db, 'contactMessages')),
      getDocs(collection(db, 'admins')),
    ]);

    return {
      applications: appSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VolunteerApplication, 'id'>) })),
      volunteers: volSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VolunteerProfile, 'id'>) })),
      events: evtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssEvent, 'id'>) })),
      registrations: regSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRegistration, 'id'>) })),
      attendance: attSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })),
      activities: actSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssActivity, 'id'>) })),
      albums: albSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryAlbum, 'id'>) })),
      galleryItems: itemSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) })),
      notices: notSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssNotice, 'id'>) })),
      achievements: achSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, 'id'>) })),
      team: teamSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) })),
      templates: tplSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateTemplate, 'id'>) })),
      certificates: certSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateRecord, 'id'>) })),
      bloodDonors: donorSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BloodDonorPledge, 'id'>) })),
      messages: msgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })),
      admins: adminSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRoleRecord, 'id'>) })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_dashboard_collections');
  }
}

export async function approveVolunteerApplication(
  application: VolunteerApplication,
  reviewNote: string,
  linkedUid?: string
): Promise<string> {
  const year = new Date().getFullYear();
  const counterKey = `volunteer_${year}`;
  const counterRef = doc(db, 'counters', counterKey);
  const volDocId = makeId('vol');
  const todayStr = new Date().toISOString().slice(0, 10);

  try {
    const generatedId = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const currentVal = counterSnap.exists() ? Number(counterSnap.data().currentValue || 0) : 0;
      const nextSeq = currentVal + 1;
      const volunteerId = formatVolunteerId(year, nextSeq);

      tx.set(counterRef, {
        key: counterKey,
        currentValue: nextSeq,
        updatedAt: serverTimestamp(),
      });

      const resolvedUid = (linkedUid || application.applicantUid || '').trim();

      tx.set(doc(db, 'volunteers', volDocId), {
        uid: resolvedUid,
        volunteerId,
        fullName: application.fullName,
        studentRegNo: application.studentRegNo,
        rollNo: application.rollNo,
        department: application.department,
        batch: application.academicBatch,
        semester: application.semester,
        photoUrl: application.profilePictureUrl || '',
        email: application.email,
        mobile: application.mobile,
        address: application.address,
        areasOfInterest: application.areasOfInterest,
        membershipStatus: 'Active',
        joinedDate: todayStr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(doc(db, 'volunteerApplications', application.id), {
        status: 'Approved',
        reviewNotes: reviewNote || `Approved with Volunteer ID ${volunteerId}`,
        updatedAt: serverTimestamp(),
      });

      tx.update(doc(db, 'applicationTrackers', application.referenceNumber), {
        status: 'Approved',
        reviewNote: reviewNote || `Approved. Volunteer ID assigned: ${volunteerId}`,
        updatedAt: serverTimestamp(),
      });

      if (resolvedUid) {
        tx.set(doc(db, 'notifications', makeId('notif')), {
          recipientUid: resolvedUid,
          title: 'NSS Volunteer Application Approved',
          titleHi: 'एनएसएस स्वयंसेवक आवेदन स्वीकृत',
          message: `Congratulations! Your NSS GEC Godda Volunteer ID is ${volunteerId}.`,
          messageHi: `बधाई हो! आपकी एनएसएस जीईसी गोड्डा स्वयंसेवक आईडी ${volunteerId} है।`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      return volunteerId;
    });

    return generatedId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `approve_application/${application.id}`);
  }
}

export async function updateApplicationReviewStatus(
  application: VolunteerApplication,
  status: ApplicationStatus,
  reviewNote: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'volunteerApplications', application.id), {
    status,
    reviewNotes: reviewNote,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'applicationTrackers', application.referenceNumber), {
    status,
    reviewNote,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteerApplications/${application.id}`);
  }
}

export async function updateVolunteerRecord(
  volDocId: string,
  updates: Partial<VolunteerProfile>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'volunteers', volDocId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteers/${volDocId}`);
  }
}

export async function upsertDocument<T extends Record<string, unknown>>(
  collectionName: string,
  docId: string | null,
  payload: T,
  hasCreatedAt = true
): Promise<string> {
  const resolvedId = docId || makeId(collectionName.slice(0, 4));
  const ref = doc(db, collectionName, resolvedId);
  try {
    if (docId) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        ...(hasCreatedAt ? { createdAt: serverTimestamp() } : {}),
        ...(collectionName === 'galleryItems' ? { createdAt: serverTimestamp() } : { updatedAt: serverTimestamp() }),
      });
    }
    return resolvedId;
  } catch (err) {
    handleFirestoreError(err, docId ? OperationType.UPDATE : OperationType.CREATE, `${collectionName}/${resolvedId}`);
  } finally {
    invalidatePublicCache();
  }
}

export async function deleteCollectionDoc(collectionName: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
    invalidatePublicCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

export async function saveAttendanceRecord(params: {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  uid: string;
  volunteerId?: string;
  volunteerName: string;
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  markedBy: string;
}): Promise<void> {
  const attId = `${params.eventId}_${params.uid}`;
  const ref = doc(db, 'attendance', attId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        status: params.status,
        hoursCredited: Number(params.hoursCredited),
        markedBy: params.markedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        eventId: params.eventId,
        eventTitle: params.eventTitle,
        eventDate: params.eventDate,
        uid: params.uid,
        volunteerId: params.volunteerId || '',
        volunteerName: params.volunteerName,
        status: params.status,
        hoursCredited: Number(params.hoursCredited),
        markedBy: params.markedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `attendance/${attId}`);
  }
}

export async function issueCertificateWithCounter(params: {
  certificateType: string;
  templateId?: string;
  uid?: string;
  volunteerId?: string;
  recipientName: string;
  eventId?: string;
  eventName: string;
  eventDate: string;
  issueDate: string;
  issuingOrganisation: string;
  bodyText: string;
  logoUrl?: string;
  signatory1Name: string;
  signatory1Title: string;
  signatory1Image?: string;
  signatory2Name?: string;
  signatory2Title?: string;
  signatory2Image?: string;
  issuedByUid: string;
}): Promise<string> {
  const year = new Date().getFullYear();
  const counterKey = `cert_${year}`;
  const counterRef = doc(db, 'counters', counterKey);

  try {
    return await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const currentVal = counterSnap.exists() ? Number(counterSnap.data().currentValue || 0) : 0;
      const nextSeq = currentVal + 1;
      const certificateId = formatCertificateId(year, nextSeq);

      tx.set(counterRef, {
        key: counterKey,
        currentValue: nextSeq,
        updatedAt: serverTimestamp(),
      });

      const fullCert: Omit<CertificateRecord, 'id'> = {
        certificateId,
        certificateType: params.certificateType,
        templateId: params.templateId || '',
        uid: params.uid || '',
        volunteerId: params.volunteerId || '',
        recipientName: params.recipientName.trim(),
        eventId: params.eventId || '',
        eventName: params.eventName.trim(),
        eventDate: params.eventDate,
        issueDate: params.issueDate,
        issuingOrganisation: params.issuingOrganisation.trim(),
        bodyText: params.bodyText.trim(),
        logoUrl: params.logoUrl || '',
        signatory1Name: params.signatory1Name.trim(),
        signatory1Title: params.signatory1Title.trim(),
        signatory1Image: params.signatory1Image || '',
        signatory2Name: params.signatory2Name || '',
        signatory2Title: params.signatory2Title || '',
        signatory2Image: params.signatory2Image || '',
        status: 'Valid',
        revokedReason: '',
        issuedBy: params.issuedByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(doc(db, 'certificates', certificateId), fullCert);

      const publicVerification = toPublicCertificateVerification({
        id: certificateId,
        ...fullCert,
      });

      tx.set(doc(db, 'certificateVerifications', certificateId), {
        ...publicVerification,
        updatedAt: serverTimestamp(),
      });

      if (params.uid) {
        tx.set(doc(db, 'notifications', makeId('notif')), {
          recipientUid: params.uid,
          title: 'New Certificate Issued',
          titleHi: 'नया प्रमाणपत्र जारी',
          message: `Your ${params.certificateType} (${certificateId}) for ${params.eventName} is now available in your portal.`,
          messageHi: `${params.eventName} के लिए आपका प्रमाणपत्र (${certificateId}) अब पोर्टल में डाउनलोड के लिए उपलब्ध है।`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      return certificateId;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'certificates');
  }
}

export async function revokeCertificate(certificateId: string, reason: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'certificates', certificateId), {
    status: 'Revoked',
    revokedReason: reason.trim(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'certificateVerifications', certificateId), {
    status: 'Revoked',
    revokedReason: reason.trim(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `certificates/${certificateId}`);
  }
}

export async function updateContactMessageStatus(
  msgId: string,
  status: 'Unread' | 'Read' | 'Resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactMessages', msgId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contactMessages/${msgId}`);
  }
}

export interface InitialSetupStatus {
  initialized: boolean;
  provisionMethod?: 'bootstrap_claim' | 'admin_sdk_cli';
}

export async function getInitialSetupLockStatus(): Promise<InitialSetupStatus> {
  try {
    const snap = await getDoc(doc(db, 'system', 'superAdminSetup'));
    if (!snap.exists()) {
      return { initialized: false };
    }
    const data = snap.data();
    return {
      initialized: data.initialized === true,
      provisionMethod: data.provisionMethod,
    };
  } catch {
    return { initialized: false };
  }
}

export async function claimInitialSuperAdminAtomic(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}): Promise<void> {
  const adminRef = doc(db, 'admins', params.uid);
  const userRef = doc(db, 'users', params.uid);
  const lockRef = doc(db, 'system', 'superAdminSetup');
  const normalizedEmail = params.email.trim().toLowerCase();

  try {
    const [existingUserSnap, existingLockSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(lockRef),
    ]);

    if (existingLockSnap.exists() && existingLockSnap.data().initialized === true) {
      throw new Error(
        'Initial Super Admin setup has already been completed and is locked. Contact an existing Super Admin.'
      );
    }

    const batch = writeBatch(db);
    batch.set(adminRef, {
      uid: params.uid,
      email: normalizedEmail,
      role: 'super_admin',
      assignedBy: 'initial_bootstrap',
      createdAt: serverTimestamp(),
    });

    if (existingUserSnap.exists()) {
      batch.update(userRef, {
        role: 'super_admin',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid: params.uid,
        email: normalizedEmail,
        displayName: params.displayName.trim() || 'NSS Super Admin',
        photoURL: params.photoURL || '',
        role: 'super_admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(lockRef, {
      docKey: 'superAdminSetup',
      initialized: true,
      provisionMethod: 'bootstrap_claim',
      lockedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system/superAdminSetup');
  }
}

export async function lockInitialSetupIfUnlocked(): Promise<boolean> {
  const lockRef = doc(db, 'system', 'superAdminSetup');
  try {
    const snap = await getDoc(lockRef);
    if (snap.exists() && snap.data().initialized === true) {
      return false;
    }
    await setDoc(lockRef, {
      docKey: 'superAdminSetup',
      initialized: true,
      provisionMethod: 'bootstrap_claim',
      lockedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system/superAdminSetup');
  }
}

export async function assignAdminRole(params: {
  targetUid: string;
  email: string;
  role: 'super_admin' | 'admin' | 'programme_officer';
  assignedByUid: string;
}): Promise<void> {
  const adminRef = doc(db, 'admins', params.targetUid);
  const userRef = doc(db, 'users', params.targetUid);
  try {
    const [adminSnap, userSnap] = await Promise.all([getDoc(adminRef), getDoc(userRef)]);
    const batch = writeBatch(db);
    if (adminSnap.exists()) {
      batch.update(adminRef, {
        email: params.email.trim().toLowerCase(),
        role: params.role,
        assignedBy: params.assignedByUid,
      });
    } else {
      batch.set(adminRef, {
        uid: params.targetUid,
        email: params.email.trim().toLowerCase(),
        role: params.role,
        assignedBy: params.assignedByUid,
        createdAt: serverTimestamp(),
      });
    }
    if (userSnap.exists()) {
      batch.update(userRef, {
        role: params.role,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${params.targetUid}`);
  }
}

export async function removeAdminRole(targetUid: string): Promise<void> {
  const adminRef = doc(db, 'admins', targetUid);
  const userRef = doc(db, 'users', targetUid);
  try {
    const userSnap = await getDoc(userRef);
    const batch = writeBatch(db);
    batch.delete(adminRef);
    if (userSnap.exists()) {
      batch.update(userRef, {
        role: 'volunteer',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${targetUid}`);
  }
}

export async function sendBroadcastNotification(params: {
  recipientUid: string;
  title: string;
  titleHi?: string;
  message: string;
  messageHi?: string;
}): Promise<void> {
  const id = makeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientUid: params.recipientUid || 'ALL',
      title: params.title.trim(),
      titleHi: params.titleHi?.trim() || '',
      message: params.message.trim(),
      messageHi: params.messageHi?.trim() || '',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function lookupUsersForAdmin(): Promise<{ uid: string; email: string; displayName: string; role: string }[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({
      uid: d.id,
      email: String(d.data().email || ''),
      displayName: String(d.data().displayName || ''),
      role: String(d.data().role || 'volunteer'),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}
