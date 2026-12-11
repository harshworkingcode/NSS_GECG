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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './config';
import { QueryCache } from '../utils/performance';
import {
  buildAuditLogDraft,
  buildPublicVolunteerHoursPayload,
  computeVolunteerHoursDashboard,
  DEFAULT_SERVICE_HOURS_RULES,
  isRecordEligibleForHours,
  normalizeServiceHoursRules,
  resolveAttendanceVerificationStatus,
  validateServiceHourEntry,
} from '../utils/hours';
import type {
  Achievement,
  AdminRoleRecord,
  AttendanceRecord,
  BlogPost,
  BloodDonorPledge,
  CertificateRecord,
  CertificateTemplate,
  CertificateVerification,
  CollaboratorsDoc,
  ContactMessage,
  EventRegistration,
  FaqItem,
  GalleryAlbum,
  GalleryItem,
  HeroSlidesDoc,
  HourAuditLog,
  LatestUpdateItem,
  MembershipStatus,
  MerchandiseOrder,
  MerchandiseOrderItem,
  MerchandiseOrderStatus,
  MerchandiseOrderTracker,
  MerchandisePaymentStatus,
  MerchandiseProduct,
  NssActivity,
  NssEvent,
  NssNotice,
  ObjectivesDoc,
  ProfessorMessagesDoc,
  PublicVolunteerHoursLedger,
  ServiceHoursRulesConfig,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
  StoreSettings,
  TeamMember,
  UserRole,
  VisitorAdminAnalytics,
  VisitorPublicStats,
  VolunteerProfile,
} from '../types/nss';
import {
  computeInitials,
  formatCertificateId,
  formatVolunteerId,
  isValidVolunteerLookupId,
  normalizeVolunteerIdInput,
  toPublicCertificateVerification,
  type BloodDonorInput,
} from '../utils/validation';
import {
  evaluateSpamSubmission,
  RATE_LIMIT_POLICIES,
  SlidingWindowRateLimiter,
  type RateLimitAction,
} from '../utils/security';
import {
  generateOrderNumber,
  isBlogPostVisiblePublicly,
  variantStockKey,
} from '../utils/store';
import { isLatestUpdateActive, sortLatestUpdates } from '../utils/homepage';
import {
  getInMemoryPortalRole,
  getInMemoryPortalToken,
  portalFetch,
  uploadPortalImageFile,
} from '../utils/portalApi';

const clientFallbackLimiter = new SlidingWindowRateLimiter();
const PUBLIC_CACHE_TTL_MS = 120_000;
const publicQueryCache = new QueryCache(64);

export function invalidatePublicCache(prefix?: string): void {
  publicQueryCache.invalidate(prefix);
}

function resolvePortalCmsBase(): '/api/superadmin/cms' | '/api/admin/cms' | null {
  const portalRole = getInMemoryPortalRole();
  if (portalRole === 'superadmin') return '/api/superadmin/cms';
  if (portalRole === 'admin') return '/api/admin/cms';
  return null;
}

interface PublicCollectionOverlay<T extends { id: string }> {
  items: T[];
  hiddenOrEditedIds: string[];
  deletedIds: string[];
}

async function fetchPublicCmsSiteContent<T>(docKey: string): Promise<Partial<T> | null> {
  if (typeof window === 'undefined') return null;
  try {
    const resp = await fetch(`/api/public/cms/site-content/${encodeURIComponent(docKey)}`, {
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    const body = (await resp.json().catch(() => null)) as { data?: Partial<T> | null } | null;
    return body?.data && typeof body.data === 'object' ? body.data : null;
  } catch {
    return null;
  }
}

async function fetchPublicCmsCollectionOverlay<T extends { id: string }>(
  collectionName: string
): Promise<PublicCollectionOverlay<T> | null> {
  if (typeof window === 'undefined') return null;
  try {
    const resp = await fetch(`/api/public/cms/collection/${encodeURIComponent(collectionName)}`, {
      cache: 'no-store',
    });
    if (!resp.ok) return null;
    const body = (await resp.json().catch(() => null)) as Partial<PublicCollectionOverlay<T>> | null;
    if (!body) return null;
    return {
      items: Array.isArray(body.items) ? body.items : [],
      hiddenOrEditedIds: Array.isArray(body.hiddenOrEditedIds) ? body.hiddenOrEditedIds : [],
      deletedIds: Array.isArray(body.deletedIds) ? body.deletedIds : [],
    };
  } catch {
    return null;
  }
}

function mergeCollectionWithOverlay<T extends { id: string }>(
  firestoreItems: T[],
  overlay: PublicCollectionOverlay<T> | null
): T[] {
  if (!overlay) return firestoreItems;
  const excludeIds = new Set<string>([
    ...(overlay.deletedIds || []),
    ...(overlay.hiddenOrEditedIds || []),
  ]);
  const filteredFs = firestoreItems.filter((item) => !excludeIds.has(item.id));
  return [...overlay.items, ...filteredFs];
}

export interface SubmissionSecurityOptions {
  honeypot?: string;
  formLoadedAt?: number;
}

async function verifySubmissionSecurity(
  action: RateLimitAction,
  options?: SubmissionSecurityOptions
): Promise<void> {
  const isFormSubmission = action === 'blood_donor' || action === 'contact';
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
  totalVerifiedHours: 0,
  communityOutreachInitiatives: 0,
  bloodDonationInitiatives: 0,
};

export const DEFAULT_CONTACT_INFO: SiteContactInfo = {
  institutionName: 'Government Engineering College Godda',
  institutionNameHi: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा',
  address: 'Vill.: Chatra, P.S.: Poreyahat, Dist.: Godda, Jharkhand – 814153',
  addressHi: 'ग्राम: चतरा, थाना: पोड़ैयाहाट, जिला: गोड्डा, झारखंड – 814153',
  officialEmail: '',
  contactPhone: '9472702655',
  officeHours: '',
  officeHoursHi: '',
  latitude: 24.6518,
  longitude: 87.2378,
  socialLinks: {},
};

export const DEFAULT_SETTINGS: SiteSettings = {
  announcementText: '',
  announcementTextHi: '',
  announcementLink: '/notices',
  announcementActive: false,
  officialLogoUrl: '/assets/aistudio/image_603871f0.png',
  collegeSealUrl: '/assets/aistudio/image_4b31e493.png',
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeEnabled: true,
  testMode: true,
  codEnabled: true,
  shippingFeeINR: 0,
  freeShippingThresholdINR: 499,
  supportEmail: '',
  supportPhone: '',
};

export const DEFAULT_LEGAL_CONTENT: SiteLegalContent = {
  privacyPolicy: [
    'NSS Government Engineering College Godda respects student, volunteer, and blood donor privacy. Personal information collected during volunteer onboarding, event participation, voluntary blood donation pledges, and contact inquiries is used strictly for official NSS unit administration, community service coordination, and verifiable certification.',
    'Confidential records—including student registration numbers, college roll numbers, personal mobile numbers, residential addresses, private volunteer profiles, admin role registries, and blood donor contact details—are restricted to authenticated NSS Programme Officers and Unit Administrators and are never exposed publicly.',
    'Public certificate and merchandise order verification expose only minimal non-personal verification fields (certificate ID, validity status, recipient name, event name, issue date, and issuing organisation; or order initials and dispatch status).',
    'Bulk data exports containing volunteer contact details or blood donor pledges are restricted strictly to authorized Unit Admins and Super Admins. Campus mapping features integrate Google Maps Platform and are subject to the Google Privacy Policy and Google Maps End User Terms.',
  ].join('\n\n'),
  privacyPolicyHi: [
    'एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा विद्यार्थियों, स्वयंसेवकों और रक्तदाताओं की गोपनीयता का पूर्ण सम्मान करता है। स्वयंसेवक सेवा, कार्यक्रम सहभागिता, स्वैच्छिक रक्तदान संकल्प और संपर्क संदेशों के माध्यम से एकत्र की गई व्यक्तिगत जानकारी का उपयोग केवल आधिकारिक एनएसएस इकाई प्रशासन, सामुदायिक सेवा समन्वय और सत्यापन योग्य प्रमाणपत्र जारी करने के लिए किया जाता है।',
    'गोपनीय अभिलेख—जिनमें विद्यार्थी पंजीकरण संख्या, रोल नंबर, व्यक्तिगत मोबाइल नंबर, आवासीय पता, निजी स्वयंसेवक प्रोफ़ाइल, प्रशासनिक विवरण और रक्तदाता संपर्क जानकारी शामिल हैं—केवल अधिकृत एनएसएस कार्यक्रम अधिकारियों और इकाई प्रशासकों के लिए सुरक्षित हैं और कभी भी सार्वजनिक रूप से प्रदर्शित नहीं किए जाते हैं।',
    'सार्वजनिक प्रमाणपत्र और ऑर्डर सत्यापन केवल न्यूनतम गैर-संवेदनशील विवरण प्रदर्शित करता है।',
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

export const DEFAULT_HERO_SLIDES: HeroSlidesDoc = {
  slides: [
    {
      id: 'gec-admin-building',
      imageUrl: '/assets/aistudio/image_bccddb1c.png',
      altText: 'Government Engineering College Godda Administrative Building campus view',
      altTextHi: 'राजकीय अभियंत्रण महाविद्यालय गोड्डा प्रशासनिक भवन परिसर दृश्य',
      focalPoint: 'center',
      displayOrder: 1,
      active: true,
    },
    {
      id: 'gec-blood-donation-camp',
      imageUrl: '/assets/aistudio/image_b05f49e5.png',
      altText: 'NSS GEC Godda volunteers and faculty at a campus blood donation camp',
      altTextHi: 'परिसर रक्तदान शिविर में एनएसएस जीईसी गोड्डा के स्वयंसेवक एवं संकाय सदस्य',
      focalPoint: 'top',
      displayOrder: 2,
      active: true,
    },
    {
      id: 'gec-seminar-hall-team',
      imageUrl: '/assets/aistudio/image_81869796.png',
      altText: 'NSS GEC Godda students and faculty coordinators in the college seminar hall',
      altTextHi: 'महाविद्यालय सेमिनार हॉल में एनएसएस जीईसी गोड्डा छात्र एवं संकाय समन्वयक',
      focalPoint: 'top',
      displayOrder: 3,
      active: true,
    },
  ],
};

export const DEFAULT_OBJECTIVES: ObjectivesDoc = {
  items: [
    {
      id: 'obj-volunteerism',
      icon: 'community',
      title: 'Promote Volunteerism',
      titleHi: 'स्वयंसेवा को प्रोत्साहन',
      description:
        'Encourage students to participate in selfless community service.',
      descriptionHi:
        'विद्यार्थियों को निःस्वार्थ सामुदायिक सेवा और जन-कल्याण कार्यों में भाग लेने के लिए प्रेरित करना।',
      displayOrder: 1,
    },
    {
      id: 'obj-leadership',
      icon: 'leadership',
      title: 'Develop Leadership Skills',
      titleHi: 'नेतृत्व कौशल का विकास',
      description:
        'Foster leadership, teamwork and organisational abilities through social projects.',
      descriptionHi:
        'सामाजिक परियोजनाओं के माध्यम से नेतृत्व क्षमता, टीम वर्क और संगठनात्मक कौशल का विकास करना।',
      displayOrder: 2,
    },
    {
      id: 'obj-awareness',
      icon: 'civic',
      title: 'Social Awareness',
      titleHi: 'सामाजिक जागरूकता',
      description:
        'Enhance awareness about social challenges and empower students to address them.',
      descriptionHi:
        'सामाजिक चुनौतियों के प्रति जागरूकता बढ़ाना और विद्यार्थियों को उनके समाधान के लिए सशक्त बनाना।',
      displayOrder: 3,
    },
    {
      id: 'obj-integration',
      icon: 'democracy',
      title: 'National Integration',
      titleHi: 'राष्ट्रीय एकता',
      description:
        'Promote unity and understanding among diverse groups.',
      descriptionHi:
        'विविध समुदायों के बीच एकता, सद्भाव और पारस्परिक समझ को बढ़ावा देना।',
      displayOrder: 4,
    },
  ],
};

export const DEFAULT_COLLABORATORS: CollaboratorsDoc = {
  items: [],
};

export const DEFAULT_PROFESSOR_MESSAGES: ProfessorMessagesDoc = {
  items: [],
};

export async function fetchServiceHoursRules(): Promise<ServiceHoursRulesConfig> {
  const raw = await getSiteContentDoc<ServiceHoursRulesConfig>(
    'serviceHoursRules',
    DEFAULT_SERVICE_HOURS_RULES
  );
  return normalizeServiceHoursRules(raw);
}

export async function saveServiceHoursRules(params: {
  rules: ServiceHoursRulesConfig;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
}): Promise<ServiceHoursRulesConfig> {
  const portalRole = getInMemoryPortalRole();
  const portalBase = resolvePortalCmsBase();
  if (!portalBase && params.actorRole !== 'super_admin') {
    throw new Error('Only Super Admins can modify NSS Unit Service Hours rules.');
  }
  const normalized = normalizeServiceHoursRules({
    ...params.rules,
    updatedBy: params.actorEmail,
  });
  // Strip undefined fields cleanly
  const serializableRules: ServiceHoursRulesConfig = {
    maxHoursPerEvent: normalized.maxHoursPerEvent,
    defaultEventHours: normalized.defaultEventHours,
    eligibleStatuses: normalized.eligibleStatuses,
    requireApproval: normalized.requireApproval,
    allowPartialHours: normalized.allowPartialHours,
    officialTargetHours: normalized.officialTargetHours,
    officialTargetLabel: normalized.officialTargetLabel || '',
    officialTargetLabelHi: normalized.officialTargetLabelHi || '',
    milestones: normalized.milestones.map((m) => ({
      id: m.id,
      label: m.label,
      ...(m.labelHi ? { labelHi: m.labelHi } : {}),
      targetHours: m.targetHours,
    })),
    correctionPolicyNote: normalized.correctionPolicyNote || '',
    updatedBy: params.actorEmail,
  };

  if (portalBase) {
    await portalFetch(`${portalBase}/site-content/serviceHoursRules`, {
      method: 'PUT',
      body: JSON.stringify({ data: serializableRules }),
    });
    await portalFetch(`${portalBase}/hourAuditLogs`, {
      method: 'POST',
      body: JSON.stringify({
        ...buildAuditLogDraft({
          targetUid: 'UNIT_POLICY',
          volunteerName: 'NSS GEC Godda Unit Policy',
          action: 'RULES_UPDATED',
          newHours: normalized.maxHoursPerEvent,
          reason: `Rules updated (default ${normalized.defaultEventHours}h, max ${normalized.maxHoursPerEvent}h, approval ${normalized.requireApproval ? 'required' : 'auto'})`,
          performedByUid: params.actorUid,
          performedByEmail: params.actorEmail,
          performedByRole: portalRole === 'superadmin' ? 'super_admin' : 'admin',
        }),
      }),
    }).catch(() => {});
    invalidatePublicCache('siteContent:serviceHoursRules');
    return normalized;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteContent', 'serviceHoursRules'), {
    sectionKey: 'serviceHoursRules',
    data: serializableRules,
    updatedBy: params.actorUid,
    updatedAt: serverTimestamp(),
  });
  const auditId = makeId('audit');
  batch.set(doc(db, 'hourAuditLogs', auditId), {
    ...buildAuditLogDraft({
      targetUid: 'UNIT_POLICY',
      volunteerName: 'NSS GEC Godda Unit Policy',
      action: 'RULES_UPDATED',
      newHours: normalized.maxHoursPerEvent,
      reason: `Rules updated (default ${normalized.defaultEventHours}h, max ${normalized.maxHoursPerEvent}h, approval ${normalized.requireApproval ? 'required' : 'auto'})`,
      performedByUid: params.actorUid,
      performedByEmail: params.actorEmail,
      performedByRole: params.actorRole,
    }),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    invalidatePublicCache('siteContent:serviceHoursRules');
    return normalized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteContent/serviceHoursRules');
  }
}

export async function getSiteContentDoc<T>(docKey: string, fallback: T): Promise<T> {
  try {
    return await publicQueryCache.getOrFetch(`siteContent:${docKey}`, PUBLIC_CACHE_TTL_MS, async () => {
      const [fsResult, serverResult] = await Promise.allSettled([
        getDoc(doc(db, 'siteContent', docKey)).then((snap) =>
          snap.exists() ? (snap.data().data as Partial<T>) : null
        ),
        fetchPublicCmsSiteContent<T>(docKey),
      ]);
      const fsData = fsResult.status === 'fulfilled' ? fsResult.value : null;
      const serverData = serverResult.status === 'fulfilled' ? serverResult.value : null;
      return {
        ...fallback,
        ...(fsData || {}),
        ...(serverData || {}),
      };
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
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/site-content/${encodeURIComponent(docKey)}`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    invalidatePublicCache(`siteContent:${docKey}`);
    return;
  }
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
  return publicQueryCache.getOrFetch(`activities:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'activities'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssActivity, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<NssActivity>('activities'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'activities');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort((a, b) =>
      (b.date || '').localeCompare(a.date || '')
    );
  });
}

export async function fetchActivityById(id: string): Promise<NssActivity | null> {
  return publicQueryCache.getOrFetch(`activity:${id}`, PUBLIC_CACHE_TTL_MS, async () => {
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDoc(doc(db, 'activities', id)).then((snap) =>
        snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<NssActivity, 'id'>) } satisfies NssActivity) : null
      ),
      fetchPublicCmsCollectionOverlay<NssActivity>('activities'),
    ]);
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (overlay) {
      if (overlay.deletedIds.includes(id)) return null;
      const serverMatch = overlay.items.find((it) => it.id === id);
      if (serverMatch) return serverMatch;
      if (overlay.hiddenOrEditedIds.includes(id)) return null;
    }
    if (fsRes.status === 'fulfilled') return fsRes.value;
    if (!overlay) handleFirestoreError(fsRes.reason, OperationType.GET, `activities/${id}`);
    return null;
  });
}

export async function fetchPublishedEvents(maxResults = 100): Promise<NssEvent[]> {
  return publicQueryCache.getOrFetch(`events:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'events'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssEvent, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<NssEvent>('events'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'events');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort((a, b) =>
      (a.date || '').localeCompare(b.date || '')
    );
  });
}

export async function fetchPublishedNotices(maxResults = 100): Promise<NssNotice[]> {
  return publicQueryCache.getOrFetch(`notices:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'notices'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssNotice, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<NssNotice>('notices'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'notices');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (b.date || '').localeCompare(a.date || '');
    });
  });
}

export async function fetchPublishedAlbums(maxResults = 60): Promise<GalleryAlbum[]> {
  return publicQueryCache.getOrFetch(`galleryAlbums:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'galleryAlbums'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryAlbum, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<GalleryAlbum>('galleryAlbums'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'galleryAlbums');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort((a, b) =>
      (b.eventDate || '').localeCompare(a.eventDate || '')
    );
  });
}

export async function fetchPublishedGalleryItems(maxResults = 180): Promise<GalleryItem[]> {
  return publicQueryCache.getOrFetch(`galleryItems:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'galleryItems'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<GalleryItem>('galleryItems'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'galleryItems');
    }
    return mergeCollectionWithOverlay(fsItems, overlay);
  });
}

export async function fetchPublishedAchievements(maxResults = 60): Promise<Achievement[]> {
  return publicQueryCache.getOrFetch(`achievements:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'achievements'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<Achievement>('achievements'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'achievements');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort((a, b) =>
      (b.date || '').localeCompare(a.date || '')
    );
  });
}

export async function fetchPublishedTeam(maxResults = 100): Promise<TeamMember[]> {
  return publicQueryCache.getOrFetch(`teamMembers:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'teamMembers'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<TeamMember>('teamMembers'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'teamMembers');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort(
      (a, b) => Number(a.displayOrder || 0) - Number(b.displayOrder || 0)
    );
  });
}

export async function fetchPublishedBlogPosts(maxResults = 60): Promise<BlogPost[]> {
  return publicQueryCache.getOrFetch(`blogPosts:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'blogPosts'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<BlogPost>('blogPosts'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'blogPosts');
    }
    const nowIso = new Date().toISOString();
    return mergeCollectionWithOverlay(fsItems, overlay)
      .filter((post) => isBlogPostVisiblePublicly(post, nowIso))
      .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
  });
}

export async function fetchBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  const cleaned = slug.trim().toLowerCase();
  if (!cleaned) return null;
  return publicQueryCache.getOrFetch(`blogPost:${cleaned}`, PUBLIC_CACHE_TTL_MS, async () => {
    const nowIso = new Date().toISOString();
    const overlay = await fetchPublicCmsCollectionOverlay<BlogPost>('blogPosts');
    if (overlay) {
      const serverMatch = overlay.items.find(
        (post) =>
          (post.slug?.toLowerCase() === cleaned || post.id === slug) &&
          isBlogPostVisiblePublicly(post, nowIso)
      );
      if (serverMatch) return serverMatch;
    }

    try {
      const q = query(
        collection(db, 'blogPosts'),
        where('slug', '==', cleaned),
        where('publishStatus', '==', 'Published'),
        limit(3)
      );
      const snap = await getDocs(q);
      const exclude = new Set([
        ...(overlay?.deletedIds || []),
        ...(overlay?.hiddenOrEditedIds || []),
      ]);
      const match = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
        .find((post) => !exclude.has(post.id) && isBlogPostVisiblePublicly(post, nowIso));
      if (match) return match;

      if (/^[a-zA-Z0-9_-]+$/.test(slug) && !exclude.has(slug)) {
        const byIdSnap = await getDoc(doc(db, 'blogPosts', slug));
        if (byIdSnap.exists()) {
          const candidate = { id: byIdSnap.id, ...(byIdSnap.data() as Omit<BlogPost, 'id'>) };
          if (isBlogPostVisiblePublicly(candidate, nowIso)) return candidate;
        }
      }
    } catch (err) {
      if (!overlay) handleFirestoreError(err, OperationType.GET, `blogPosts/${cleaned}`);
    }
    return null;
  });
}

export async function fetchPublishedFaqs(maxResults = 100): Promise<FaqItem[]> {
  return publicQueryCache.getOrFetch(`faqs:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'faqs'),
      where('publishStatus', '==', 'Published'),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<FaqItem>('faqs'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'faqs');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort(
      (a, b) => Number(a.displayOrder || 0) - Number(b.displayOrder || 0)
    );
  });
}

export async function fetchPublishedLatestUpdates(
  maxResults = 60,
  includeExpired = false
): Promise<LatestUpdateItem[]> {
  return publicQueryCache.getOrFetch(
    `latestUpdates:${maxResults}:${includeExpired ? 'all' : 'active'}`,
    PUBLIC_CACHE_TTL_MS,
    async () => {
      const q = query(
        collection(db, 'latestUpdates'),
        where('publishStatus', '==', 'Published'),
        limit(maxResults)
      );
      const [fsRes, overlayRes] = await Promise.allSettled([
        getDocs(q).then((snap) =>
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LatestUpdateItem, 'id'>) }))
        ),
        fetchPublicCmsCollectionOverlay<LatestUpdateItem>('latestUpdates'),
      ]);
      const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
      const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
      if (fsRes.status === 'rejected' && !overlay) {
        handleFirestoreError(fsRes.reason, OperationType.LIST, 'latestUpdates');
      }
      const items = mergeCollectionWithOverlay(fsItems, overlay);
      const filtered = includeExpired ? items : items.filter((item) => isLatestUpdateActive(item));
      return sortLatestUpdates(filtered);
    }
  );
}

export type PublicMediaSection =
  | 'branding'
  | 'objectives'
  | 'activities'
  | 'gallery'
  | 'notices'
  | 'achievements'
  | 'merchandise'
  | 'certificates'
  | 'team';

export async function uploadPublicMediaFile(
  file: File,
  section: PublicMediaSection
): Promise<string> {
  const portalRole = getInMemoryPortalRole();
  const portalToken = getInMemoryPortalToken();
  if (portalRole || portalToken) {
    return uploadPortalImageFile(file, section, portalRole === 'superadmin' ? 'superadmin' : 'admin');
  }

  const allowsPdf = section === 'notices' || section === 'activities';
  const validImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const isImage = validImageTypes.includes(file.type);
  const isPdf = allowsPdf && file.type === 'application/pdf';

  if (!isImage && !isPdf) {
    throw new Error(
      allowsPdf
        ? 'Unsupported file type. Please select a JPG, PNG, WebP image or PDF document.'
        : 'Unsupported image type. Please select a JPG, PNG, or WebP file.'
    );
  }

  const maxBytes = isPdf ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      isPdf ? 'Document file size must be 10 MB or less.' : 'Image file size must be 5 MB or less.'
    );
  }

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'upload';
  const objectPath = `public/${section}/${Date.now()}_${sanitizedName}`;
  const storageRef = ref(storage, objectPath);
  await uploadBytes(storageRef, file, {
    contentType: file.type,
    cacheControl: 'public,max-age=3600',
  });
  return getDownloadURL(storageRef);
}

export async function trackAndFetchVisitorStats(): Promise<VisitorPublicStats> {
  const fallback: VisitorPublicStats = {
    totalVisits: 0,
    uniqueVisitors: 0,
  };
  try {
    const resp = await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
    });
    if (resp.ok) {
      return (await resp.json()) as VisitorPublicStats;
    }
  } catch {
    // Fallback to public-stats GET below
  }

  try {
    const resp = await fetch('/api/analytics/public-stats', {
      credentials: 'same-origin',
    });
    if (resp.ok) {
      return (await resp.json()) as VisitorPublicStats;
    }
  } catch {
    // Graceful fallback when backend analytics route is unreachable
  }
  return fallback;
}

export async function fetchAdminVisitorAnalytics(): Promise<VisitorAdminAnalytics | null> {
  const portalToken = getInMemoryPortalToken();
  const firebaseToken = portalToken
    ? null
    : await auth.currentUser?.getIdToken().catch(() => null);
  const token = portalToken || firebaseToken;
  try {
    const resp = await fetch('/api/analytics/admin-details', {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'same-origin',
    });
    if (!resp.ok) {
      return null;
    }
    return (await resp.json()) as VisitorAdminAnalytics;
  } catch {
    return null;
  }
}

export async function fetchActiveMerchandiseProducts(maxResults = 80): Promise<MerchandiseProduct[]> {
  return publicQueryCache.getOrFetch(`merchandiseProducts:${maxResults}`, PUBLIC_CACHE_TTL_MS, async () => {
    const q = query(
      collection(db, 'merchandiseProducts'),
      where('active', '==', true),
      limit(maxResults)
    );
    const [fsRes, overlayRes] = await Promise.allSettled([
      getDocs(q).then((snap) =>
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MerchandiseProduct, 'id'>) }))
      ),
      fetchPublicCmsCollectionOverlay<MerchandiseProduct>('merchandiseProducts'),
    ]);
    const fsItems = fsRes.status === 'fulfilled' ? fsRes.value : [];
    const overlay = overlayRes.status === 'fulfilled' ? overlayRes.value : null;
    if (fsRes.status === 'rejected' && !overlay) {
      handleFirestoreError(fsRes.reason, OperationType.LIST, 'merchandiseProducts');
    }
    return mergeCollectionWithOverlay(fsItems, overlay).sort(
      (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    );
  });
}

export async function fetchMerchandiseProductBySlugOrId(slugOrId: string): Promise<MerchandiseProduct | null> {
  const cleaned = slugOrId.trim();
  if (!cleaned) return null;
  return publicQueryCache.getOrFetch(`merchandiseProduct:${cleaned}`, PUBLIC_CACHE_TTL_MS, async () => {
    const overlay = await fetchPublicCmsCollectionOverlay<MerchandiseProduct>('merchandiseProducts');
    if (overlay) {
      if (overlay.deletedIds.includes(cleaned)) return null;
      const serverMatch = overlay.items.find(
        (p) => (p.id === cleaned || p.slug === cleaned.toLowerCase()) && p.active === true
      );
      if (serverMatch) return serverMatch;
      if (overlay.hiddenOrEditedIds.includes(cleaned)) return null;
    }

    try {
      const byIdSnap = await getDoc(doc(db, 'merchandiseProducts', cleaned));
      if (byIdSnap.exists()) {
        const prod = { id: byIdSnap.id, ...(byIdSnap.data() as Omit<MerchandiseProduct, 'id'>) };
        if (prod.active) return prod;
      }
      const q = query(
        collection(db, 'merchandiseProducts'),
        where('slug', '==', cleaned.toLowerCase()),
        where('active', '==', true),
        limit(2)
      );
      const snap = await getDocs(q);
      if (snap.empty) return null;
      const d = snap.docs[0];
      if (overlay?.deletedIds.includes(d.id) || overlay?.hiddenOrEditedIds.includes(d.id)) {
        return null;
      }
      return { id: d.id, ...(d.data() as Omit<MerchandiseProduct, 'id'>) };
    } catch (err) {
      if (!overlay) handleFirestoreError(err, OperationType.GET, `merchandiseProducts/${cleaned}`);
    }
    return null;
  });
}

export async function submitMerchandiseOrder(params: {
  customerUid?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  notes?: string;
  items: MerchandiseOrderItem[];
  subtotalINR: number;
  shippingINR: number;
  totalINR: number;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: MerchandisePaymentStatus;
  paymentMode: 'test' | 'live' | 'cod';
  paymentOrderId?: string;
  paymentId?: string;
  paymentSignature?: string;
}): Promise<string> {
  await verifySubmissionSecurity('merchandise_order');

  const orderNumber = generateOrderNumber();
  const orderDocId = makeId('ord');
  const todayStr = new Date().toISOString().slice(0, 10);
  const itemCount = params.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const batch = writeBatch(db);
  batch.set(doc(db, 'merchandiseOrders', orderDocId), {
    orderNumber,
    customerUid: params.customerUid || '',
    customerName: params.customerName.trim(),
    customerEmail: params.customerEmail.trim().toLowerCase(),
    customerPhone: params.customerPhone.trim(),
    addressLine: params.addressLine.trim(),
    city: params.city.trim(),
    state: params.state.trim(),
    pinCode: params.pinCode.trim(),
    notes: (params.notes || '').trim(),
    items: params.items,
    subtotalINR: Number(params.subtotalINR),
    shippingINR: Number(params.shippingINR),
    totalINR: Number(params.totalINR),
    paymentMethod: params.paymentMethod,
    paymentStatus: params.paymentStatus,
    paymentMode: params.paymentMode,
    paymentOrderId: params.paymentOrderId || '',
    paymentId: params.paymentId || '',
    paymentSignature: params.paymentSignature || '',
    orderStatus: 'Pending',
    trackingCarrier: '',
    trackingNote:
      params.paymentMode === 'test'
        ? 'Order placed in Sandbox Test Mode. Awaiting unit store confirmation.'
        : 'Order received and queued for unit confirmation.',
    pricingVerifiedByServer: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'merchandiseOrderTrackers', orderNumber), {
    orderNumber,
    customerInitials: computeInitials(params.customerName),
    orderStatus: 'Pending',
    paymentStatus: params.paymentStatus,
    totalINR: Number(params.totalINR),
    itemCount,
    submittedDate: todayStr,
    trackingCarrier: '',
    trackingNote: 'Order received and queued for NSS GEC Godda store confirmation.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return orderNumber;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `merchandiseOrders/${orderDocId}`);
  }
}

export async function trackMerchandiseOrderByNumber(orderNumber: string): Promise<MerchandiseOrderTracker | null> {
  const cleaned = orderNumber.trim().toUpperCase();
  if (!cleaned || !/^[A-Z0-9_-]{4,40}$/.test(cleaned)) return null;
  await verifySubmissionSecurity('track_order');

  if (typeof window !== 'undefined') {
    try {
      const apiResp = await fetch(`/api/public/cms/track-order/${encodeURIComponent(cleaned)}`, {
        cache: 'no-store',
      });
      if (apiResp.ok) {
        const body = (await apiResp.json().catch(() => null)) as {
          found?: boolean;
          tracker?: MerchandiseOrderTracker;
        } | null;
        if (body?.found && body.tracker) return body.tracker;
      }
    } catch {
      // Fallback to Firestore
    }
  }

  try {
    const snap = await getDoc(doc(db, 'merchandiseOrderTrackers', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as MerchandiseOrderTracker;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `merchandiseOrderTrackers/${cleaned}`);
  }
}

export async function fetchVolunteerMerchandiseOrders(uid: string): Promise<MerchandiseOrder[]> {
  try {
    const q = query(collection(db, 'merchandiseOrders'), where('customerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MerchandiseOrder, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `merchandiseOrders/${uid}`);
  }
}

export async function updateMerchandiseOrderStatus(params: {
  order: MerchandiseOrder;
  orderStatus: MerchandiseOrderStatus;
  paymentStatus: MerchandisePaymentStatus;
  trackingCarrier: string;
  trackingNote: string;
  deductInventoryOnConfirm?: boolean;
}): Promise<void> {
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/merchandiseOrders/${encodeURIComponent(params.order.id)}`, {
      method: 'PUT',
      body: JSON.stringify({
        orderStatus: params.orderStatus,
        paymentStatus: params.paymentStatus,
        trackingCarrier: params.trackingCarrier.trim(),
        trackingNote: params.trackingNote.trim(),
      }),
    });
    await portalFetch(
      `${portalBase}/merchandiseOrderTrackers/${encodeURIComponent(params.order.orderNumber)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          orderNumber: params.order.orderNumber,
          orderStatus: params.orderStatus,
          paymentStatus: params.paymentStatus,
          trackingCarrier: params.trackingCarrier.trim(),
          trackingNote: params.trackingNote.trim(),
        }),
      }
    );
    invalidatePublicCache('merchandiseProduct');
    return;
  }

  const orderRef = doc(db, 'merchandiseOrders', params.order.id);
  const trackerRef = doc(db, 'merchandiseOrderTrackers', params.order.orderNumber);
  const shouldDeductStock =
    Boolean(params.deductInventoryOnConfirm) &&
    params.order.orderStatus === 'Pending' &&
    params.orderStatus === 'Confirmed';

  try {
    if (shouldDeductStock) {
      await runTransaction(db, async (tx) => {
        const productRefs = [...new Set(params.order.items.map((item) => item.productId))].map((id) =>
          doc(db, 'merchandiseProducts', id)
        );
        const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));
        const snapMap = new Map(productSnaps.map((s) => [s.id, s]));

        for (const item of params.order.items) {
          const snap = snapMap.get(item.productId);
          if (!snap || !snap.exists()) continue;
          const data = snap.data() as Omit<MerchandiseProduct, 'id'>;
          const nextTotal = Math.max(0, Number(data.totalStock || 0) - Number(item.quantity || 0));
          const vStock = { ...(data.variantStock || {}) };
          const key = variantStockKey(item.size, item.color);
          if (typeof vStock[key] === 'number') {
            vStock[key] = Math.max(0, Number(vStock[key]) - Number(item.quantity || 0));
          }
          tx.update(snap.ref, {
            totalStock: nextTotal,
            variantStock: vStock,
            updatedAt: serverTimestamp(),
          });
        }

        tx.update(orderRef, {
          orderStatus: params.orderStatus,
          paymentStatus: params.paymentStatus,
          trackingCarrier: params.trackingCarrier.trim(),
          trackingNote: params.trackingNote.trim(),
          updatedAt: serverTimestamp(),
        });

        tx.update(trackerRef, {
          orderStatus: params.orderStatus,
          paymentStatus: params.paymentStatus,
          trackingCarrier: params.trackingCarrier.trim(),
          trackingNote: params.trackingNote.trim(),
          updatedAt: serverTimestamp(),
        });
      });
    } else {
      const batch = writeBatch(db);
      batch.update(orderRef, {
        orderStatus: params.orderStatus,
        paymentStatus: params.paymentStatus,
        trackingCarrier: params.trackingCarrier.trim(),
        trackingNote: params.trackingNote.trim(),
        updatedAt: serverTimestamp(),
      });
      batch.update(trackerRef, {
        orderStatus: params.orderStatus,
        paymentStatus: params.paymentStatus,
        trackingCarrier: params.trackingCarrier.trim(),
        trackingNote: params.trackingNote.trim(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
    invalidatePublicCache('merchandiseProduct');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `merchandiseOrders/${params.order.id}`);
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

  if (typeof window !== 'undefined') {
    try {
      const apiResp = await fetch(`/api/public/cms/verify-certificate/${encodeURIComponent(cleaned)}`, {
        cache: 'no-store',
      });
      if (apiResp.ok) {
        const body = (await apiResp.json().catch(() => null)) as {
          found?: boolean;
          record?: CertificateVerification;
        } | null;
        if (body?.found && body.record) return body.record;
      }
    } catch {
      // Fallback to Firestore
    }
  }

  try {
    const snap = await getDoc(doc(db, 'certificateVerifications', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as CertificateVerification;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `certificateVerifications/${cleaned}`);
  }
}

export async function fetchPublicVolunteerHoursById(
  volunteerId: string
): Promise<PublicVolunteerHoursLedger | null> {
  const cleaned = normalizeVolunteerIdInput(volunteerId);
  if (!cleaned || !isValidVolunteerLookupId(cleaned)) return null;
  await verifySubmissionSecurity('lookup_hours');

  const [apiResult, firestoreResult] = await Promise.allSettled([
    fetch(`/api/public-hours/${encodeURIComponent(cleaned)}`, {
      cache: 'no-store',
    }).then(async (resp) => {
      if (!resp.ok) return null;
      const body = (await resp.json().catch(() => null)) as {
        ledger?: PublicVolunteerHoursLedger;
      } | null;
      return body?.ledger || null;
    }),
    getDoc(doc(db, 'publicVolunteerHours', cleaned)).then((snap) =>
      snap.exists() ? (snap.data() as PublicVolunteerHoursLedger) : null
    ),
  ]);

  const apiLedger = apiResult.status === 'fulfilled' ? apiResult.value : null;
  const fsLedger = firestoreResult.status === 'fulfilled' ? firestoreResult.value : null;

  if (apiLedger && fsLedger) {
    return (apiLedger.lastUpdatedIso || '') >= (fsLedger.lastUpdatedIso || '')
      ? apiLedger
      : fsLedger;
  }
  if (apiLedger) return apiLedger;
  if (fsLedger) return fsLedger;
  if (firestoreResult.status === 'rejected') {
    handleFirestoreError(firestoreResult.reason, OperationType.GET, `publicVolunteerHours/${cleaned}`);
  }
  return null;
}

// ---------- ADMIN / PROGRAMME OFFICER OPERATIONS ----------

export async function syncUnitStatisticsAggregate(params: {
  volunteers: VolunteerProfile[];
  activities: NssActivity[];
  events: NssEvent[];
  attendance: AttendanceRecord[];
  rules: ServiceHoursRulesConfig;
  actorUid: string;
}): Promise<SiteStatistics | null> {
  try {
    const existingSnap = await getDoc(doc(db, 'siteContent', 'statistics'));
    const existingData = existingSnap.exists()
      ? { ...DEFAULT_STATISTICS, ...(existingSnap.data().data as Partial<SiteStatistics>) }
      : { ...DEFAULT_STATISTICS };

    const activeVolunteers = params.volunteers.filter((v) => v.membershipStatus === 'Active').length;
    const publishedActivities = params.activities.filter((a) => a.publishStatus === 'Published').length;
    const publishedEvents = params.events.filter((e) => e.publishStatus === 'Published').length;

    const approvedAttendanceHours = params.attendance
      .filter((r) => resolveAttendanceVerificationStatus(r) === 'Approved' && isRecordEligibleForHours(r, params.rules))
      .reduce((sum, r) => sum + Math.max(0, Number(r.hoursCredited || 0)), 0);
    const adjustmentHours = params.volunteers
      .filter((v) => v.membershipStatus === 'Active')
      .reduce((sum, v) => sum + Math.max(0, Number(v.adjustmentHours || 0)), 0);
    const totalVerifiedHours = Math.round((approvedAttendanceHours + adjustmentHours) * 100) / 100;

    const nextStats: SiteStatistics = {
      ...existingData,
      totalVolunteers: activeVolunteers,
      totalActivities: publishedActivities,
      totalEvents: publishedEvents,
      totalVerifiedHours,
    };

    const unchanged =
      existingData.totalVolunteers === nextStats.totalVolunteers &&
      existingData.totalActivities === nextStats.totalActivities &&
      existingData.totalEvents === nextStats.totalEvents &&
      Number(existingData.totalVerifiedHours || 0) === nextStats.totalVerifiedHours;

    if (!unchanged) {
      await setDoc(doc(db, 'siteContent', 'statistics'), {
        sectionKey: 'statistics',
        data: nextStats,
        updatedBy: params.actorUid,
        updatedAt: serverTimestamp(),
      });
      invalidatePublicCache('siteContent:statistics');
    }
    return nextStats;
  } catch {
    return null;
  }
}

export async function fetchAllAdminCollections(): Promise<{
  volunteers: VolunteerProfile[];
  events: NssEvent[];
  registrations: EventRegistration[];
  attendance: AttendanceRecord[];
  hourAuditLogs: HourAuditLog[];
  serviceHoursRules: ServiceHoursRulesConfig;
  activities: NssActivity[];
  latestUpdates: LatestUpdateItem[];
  albums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  notices: NssNotice[];
  achievements: Achievement[];
  team: TeamMember[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  merchandiseProducts: MerchandiseProduct[];
  merchandiseOrders: MerchandiseOrder[];
  templates: CertificateTemplate[];
  certificates: CertificateRecord[];
  bloodDonors: BloodDonorPledge[];
  messages: ContactMessage[];
  admins: AdminRoleRecord[];
}> {
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    const overview = await portalFetch<{
      siteContent: Record<string, unknown>;
      collections: Record<string, Array<Record<string, unknown> & { id: string }>>;
      deletedIds: Record<string, string[]>;
    }>(`${portalBase}/overview`);

    const mapPublic = async <T extends { id: string }>(col: string, publishedOnly = false) => {
      const serverItems = (overview.collections?.[col] || []) as unknown as T[];
      const deleted = new Set(overview.deletedIds?.[col] || []);
      const serverIds = new Set(serverItems.map((x) => x.id));
      let fsItems: T[] = [];
      try {
        const qRef = publishedOnly
          ? query(collection(db, col), where('publishStatus', '==', 'Published'), limit(120))
          : collection(db, col);
        const snap = await getDocs(qRef);
        fsItems = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as unknown as T);
      } catch {
        // Collection may require Firebase Auth PII claim; server store items still work
      }
      const remainingFs = fsItems.filter((item) => !deleted.has(item.id) && !serverIds.has(item.id));
      return [...serverItems, ...remainingFs];
    };

    const [
      volunteers,
      events,
      registrations,
      attendance,
      hourAuditLogs,
      serviceHoursRules,
      activities,
      latestUpdates,
      albums,
      galleryItems,
      notices,
      achievements,
      team,
      blogPosts,
      faqs,
      merchandiseProducts,
      merchandiseOrders,
      templates,
      certificates,
      bloodDonors,
      messages,
      admins,
    ] = await Promise.all([
      mapPublic<VolunteerProfile>('volunteers'),
      mapPublic<NssEvent>('events', true),
      mapPublic<EventRegistration>('eventRegistrations'),
      mapPublic<AttendanceRecord>('attendance'),
      mapPublic<HourAuditLog>('hourAuditLogs'),
      fetchServiceHoursRules(),
      mapPublic<NssActivity>('activities', true),
      mapPublic<LatestUpdateItem>('latestUpdates', true),
      mapPublic<GalleryAlbum>('galleryAlbums', true),
      mapPublic<GalleryItem>('galleryItems', true),
      mapPublic<NssNotice>('notices', true),
      mapPublic<Achievement>('achievements', true),
      mapPublic<TeamMember>('teamMembers', true),
      mapPublic<BlogPost>('blogPosts', true),
      mapPublic<FaqItem>('faqs', true),
      mapPublic<MerchandiseProduct>('merchandiseProducts'),
      mapPublic<MerchandiseOrder>('merchandiseOrders'),
      mapPublic<CertificateTemplate>('certificateTemplates'),
      mapPublic<CertificateRecord>('certificates'),
      mapPublic<BloodDonorPledge>('bloodDonors'),
      mapPublic<ContactMessage>('contactMessages'),
      portalBase === '/api/superadmin/cms'
        ? mapPublic<AdminRoleRecord>('admins')
        : Promise.resolve([] as AdminRoleRecord[]),
    ]);

    return {
      volunteers,
      events,
      registrations,
      attendance,
      hourAuditLogs,
      serviceHoursRules,
      activities,
      latestUpdates: sortLatestUpdates(latestUpdates),
      albums,
      galleryItems,
      notices,
      achievements,
      team,
      blogPosts,
      faqs: faqs.sort((a, b) => Number(a.displayOrder || 0) - Number(b.displayOrder || 0)),
      merchandiseProducts,
      merchandiseOrders,
      templates,
      certificates,
      bloodDonors,
      messages,
      admins,
    };
  }

  try {
    const [
      volSnap,
      evtSnap,
      regSnap,
      attSnap,
      auditSnap,
      serviceHoursRules,
      actSnap,
      updatesSnap,
      albSnap,
      itemSnap,
      notSnap,
      achSnap,
      teamSnap,
      blogSnap,
      faqSnap,
      prodSnap,
      ordSnap,
      tplSnap,
      certSnap,
      donorSnap,
      msgSnap,
      adminSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'volunteers')).catch(() => null),
      getDocs(collection(db, 'events')).catch(() => null),
      getDocs(collection(db, 'eventRegistrations')).catch(() => null),
      getDocs(collection(db, 'attendance')).catch(() => null),
      getDocs(query(collection(db, 'hourAuditLogs'), orderBy('createdAt', 'desc'), limit(300))).catch(() => null),
      fetchServiceHoursRules(),
      getDocs(collection(db, 'activities')).catch(() => null),
      getDocs(collection(db, 'latestUpdates')).catch(() => null),
      getDocs(collection(db, 'galleryAlbums')).catch(() => null),
      getDocs(collection(db, 'galleryItems')).catch(() => null),
      getDocs(collection(db, 'notices')).catch(() => null),
      getDocs(collection(db, 'achievements')).catch(() => null),
      getDocs(collection(db, 'teamMembers')).catch(() => null),
      getDocs(collection(db, 'blogPosts')).catch(() => null),
      getDocs(collection(db, 'faqs')).catch(() => null),
      getDocs(collection(db, 'merchandiseProducts')).catch(() => null),
      getDocs(collection(db, 'merchandiseOrders')).catch(() => null),
      getDocs(collection(db, 'certificateTemplates')).catch(() => null),
      getDocs(collection(db, 'certificates')).catch(() => null),
      getDocs(collection(db, 'bloodDonors')).catch(() => null),
      getDocs(collection(db, 'contactMessages')).catch(() => null),
      getDocs(collection(db, 'admins')).catch(() => null),
    ]);

    const volunteers = volSnap ? volSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VolunteerProfile, 'id'>) })) : [];
    const events = evtSnap ? evtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssEvent, 'id'>) })) : [];
    const attendance = attSnap ? attSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })) : [];
    const activities = actSnap ? actSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssActivity, 'id'>) })) : [];

    if (auth.currentUser?.uid) {
      void syncUnitStatisticsAggregate({
        volunteers,
        activities,
        events,
        attendance,
        rules: serviceHoursRules,
        actorUid: auth.currentUser.uid,
      });
    }

    return {
      volunteers,
      events,
      registrations: regSnap ? regSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRegistration, 'id'>) })) : [],
      attendance,
      hourAuditLogs: auditSnap
        ? auditSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HourAuditLog, 'id'>) }))
        : [],
      serviceHoursRules,
      activities,
      latestUpdates: updatesSnap
        ? sortLatestUpdates(
            updatesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LatestUpdateItem, 'id'>) }))
          )
        : [],
      albums: albSnap ? albSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryAlbum, 'id'>) })) : [],
      galleryItems: itemSnap ? itemSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) })) : [],
      notices: notSnap ? notSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NssNotice, 'id'>) })) : [],
      achievements: achSnap ? achSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, 'id'>) })) : [],
      team: teamSnap ? teamSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) })) : [],
      blogPosts: blogSnap ? blogSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })) : [],
      faqs: faqSnap
        ? faqSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }))
            .sort((a, b) => a.displayOrder - b.displayOrder)
        : [],
      merchandiseProducts: prodSnap ? prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MerchandiseProduct, 'id'>) })) : [],
      merchandiseOrders: ordSnap ? ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MerchandiseOrder, 'id'>) })) : [],
      templates: tplSnap ? tplSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateTemplate, 'id'>) })) : [],
      certificates: certSnap ? certSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CertificateRecord, 'id'>) })) : [],
      bloodDonors: donorSnap ? donorSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BloodDonorPledge, 'id'>) })) : [],
      messages: msgSnap ? msgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })) : [],
      admins: adminSnap ? adminSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRoleRecord, 'id'>) })) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_dashboard_collections');
  }
}

export async function updateVolunteerRecord(
  volDocId: string,
  updates: Partial<VolunteerProfile>,
  publicSyncContext?: {
    volunteer: VolunteerProfile;
    attendance: AttendanceRecord[];
    rules?: ServiceHoursRulesConfig;
  }
): Promise<void> {
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/volunteers/${encodeURIComponent(volDocId)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    if (publicSyncContext && isValidVolunteerLookupId(publicSyncContext.volunteer.volunteerId)) {
      const mergedVolunteer: VolunteerProfile = {
        ...publicSyncContext.volunteer,
        ...updates,
      };
      const publicPayload = buildPublicVolunteerHoursPayload({
        volunteer: mergedVolunteer,
        attendance: publicSyncContext.attendance,
        rules: publicSyncContext.rules,
      });
      await portalFetch(
        `${portalBase}/publicVolunteerHours/${encodeURIComponent(publicPayload.volunteerId)}`,
        {
          method: 'PUT',
          body: JSON.stringify(publicPayload),
        }
      ).catch(() => {});
    }
    return;
  }

  try {
    if (publicSyncContext && isValidVolunteerLookupId(publicSyncContext.volunteer.volunteerId)) {
      const mergedVolunteer: VolunteerProfile = {
        ...publicSyncContext.volunteer,
        ...updates,
      };
      const publicPayload = buildPublicVolunteerHoursPayload({
        volunteer: mergedVolunteer,
        attendance: publicSyncContext.attendance,
        rules: publicSyncContext.rules,
      });
      const batch = writeBatch(db);
      batch.update(doc(db, 'volunteers', volDocId), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'publicVolunteerHours', publicPayload.volunteerId), {
        ...publicPayload,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'volunteers', volDocId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteers/${volDocId}`);
  }
}

export async function createVolunteerWithCounter(params: {
  fullName: string;
  studentRegNo: string;
  rollNo: string;
  department: string;
  batch: string;
  semester: string;
  email: string;
  mobile: string;
  address?: string;
  photoUrl?: string;
  membershipStatus?: MembershipStatus;
  initialAdjustmentHours?: number;
}): Promise<VolunteerProfile> {
  const portalBase = resolvePortalCmsBase();
  const year = new Date().getFullYear();
  const volDocId = makeId('vol');
  const joinedDate = new Date().toISOString().slice(0, 10);
  const safeAdjustment = Math.min(
    1000,
    Math.max(0, Math.round(Number(params.initialAdjustmentHours || 0) * 100) / 100)
  );
  const status: MembershipStatus = params.membershipStatus || 'Active';

  if (portalBase) {
    const overview = await portalFetch<{
      collections?: { volunteers?: Array<Record<string, unknown>> };
    }>(`${portalBase}/overview`);
    const existingList = overview.collections?.volunteers || [];
    const prefix = `NSS-GECG-${year}-`;
    let maxSeq = existingList.length;
    for (const v of existingList) {
      const rawId = String(v.volunteerId || '');
      if (rawId.startsWith(prefix)) {
        const tail = Number(rawId.slice(prefix.length));
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    }
    const volunteerId = formatVolunteerId(year, maxSeq + 1);
    const volunteerBase: Omit<VolunteerProfile, 'id' | 'createdAt' | 'updatedAt'> = {
      volunteerId,
      fullName: params.fullName.trim(),
      studentRegNo: params.studentRegNo.trim(),
      rollNo: params.rollNo.trim(),
      department: params.department.trim(),
      batch: params.batch.trim(),
      semester: params.semester.trim(),
      ...(params.photoUrl?.trim() ? { photoUrl: params.photoUrl.trim() } : {}),
      email: params.email.trim().toLowerCase(),
      mobile: params.mobile.trim(),
      ...(params.address?.trim() ? { address: params.address.trim() } : {}),
      membershipStatus: status,
      joinedDate,
      attendanceHours: 0,
      adjustmentHours: safeAdjustment,
      eventsAttendedCount: 0,
      verifiedHourRecords: [],
    };
    await portalFetch(`${portalBase}/volunteers/${encodeURIComponent(volDocId)}`, {
      method: 'PUT',
      body: JSON.stringify(volunteerBase),
    });
    const createdProfile: VolunteerProfile = {
      id: volDocId,
      ...volunteerBase,
    };
    const publicPayload = buildPublicVolunteerHoursPayload({
      volunteer: createdProfile,
      attendance: [],
      adjustmentHoursOverride: safeAdjustment,
    });
    await portalFetch(`${portalBase}/publicVolunteerHours/${encodeURIComponent(volunteerId)}`, {
      method: 'PUT',
      body: JSON.stringify(publicPayload),
    }).catch(() => {});
    return createdProfile;
  }

  const counterKey = `vol_${year}`;
  const counterRef = doc(db, 'counters', counterKey);

  try {
    return await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const currentVal = counterSnap.exists() ? Number(counterSnap.data().currentValue || 0) : 0;
      const nextSeq = currentVal + 1;
      const volunteerId = formatVolunteerId(year, nextSeq);

      tx.set(counterRef, {
        key: counterKey,
        currentValue: nextSeq,
        updatedAt: serverTimestamp(),
      });

      const volunteerBase: Omit<VolunteerProfile, 'id' | 'createdAt' | 'updatedAt'> = {
        volunteerId,
        fullName: params.fullName.trim(),
        studentRegNo: params.studentRegNo.trim(),
        rollNo: params.rollNo.trim(),
        department: params.department.trim(),
        batch: params.batch.trim(),
        semester: params.semester.trim(),
        ...(params.photoUrl?.trim() ? { photoUrl: params.photoUrl.trim() } : {}),
        email: params.email.trim().toLowerCase(),
        mobile: params.mobile.trim(),
        ...(params.address?.trim() ? { address: params.address.trim() } : {}),
        membershipStatus: status,
        joinedDate,
        attendanceHours: 0,
        adjustmentHours: safeAdjustment,
        eventsAttendedCount: 0,
        verifiedHourRecords: [],
      };

      tx.set(doc(db, 'volunteers', volDocId), {
        ...volunteerBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const createdProfile: VolunteerProfile = {
        id: volDocId,
        ...volunteerBase,
      };
      const publicPayload = buildPublicVolunteerHoursPayload({
        volunteer: createdProfile,
        attendance: [],
        adjustmentHoursOverride: safeAdjustment,
      });

      tx.set(doc(db, 'publicVolunteerHours', volunteerId), {
        ...publicPayload,
        updatedAt: serverTimestamp(),
      });

      return createdProfile;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'volunteers');
  }
}

export async function syncAllPublicVolunteerHours(
  volunteers: VolunteerProfile[],
  attendance: AttendanceRecord[],
  rules?: ServiceHoursRulesConfig
): Promise<number> {
  const validVolunteers = volunteers.filter((v) => isValidVolunteerLookupId(v.volunteerId));
  if (validVolunteers.length === 0) return 0;

  const CHUNK_SIZE = 350;
  let synced = 0;

  try {
    for (let i = 0; i < validVolunteers.length; i += CHUNK_SIZE) {
      const chunk = validVolunteers.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const vol of chunk) {
        const publicPayload = buildPublicVolunteerHoursPayload({
          volunteer: vol,
          attendance,
          rules,
        });
        batch.set(doc(db, 'publicVolunteerHours', publicPayload.volunteerId), {
          ...publicPayload,
          updatedAt: serverTimestamp(),
        });
        synced += 1;
      }
      await batch.commit();
    }
    return synced;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'publicVolunteerHours');
  }
}

export async function upsertDocument<T extends Record<string, unknown>>(
  collectionName: string,
  docId: string | null,
  payload: T,
  hasCreatedAt = true
): Promise<string> {
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    const endpoint = docId
      ? `${portalBase}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`
      : `${portalBase}/${encodeURIComponent(collectionName)}`;
    const res = await portalFetch<{ item: { id: string } }>(endpoint, {
      method: docId ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    invalidatePublicCache();
    return res.item.id;
  }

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
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(
      `${portalBase}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    );
    invalidatePublicCache();
    return;
  }

  try {
    await deleteDoc(doc(db, collectionName, docId));
    invalidatePublicCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

async function validateActionWithBackend(params: {
  actionType: 'record_attendance' | 'approve_hours' | 'reject_hours' | 'correct_hours';
  eventId?: string;
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  reason?: string;
  rules: ServiceHoursRulesConfig;
  event?: NssEvent | null;
}): Promise<{ normalizedHours: number; requireApproval: boolean }> {
  const localValidation = validateServiceHourEntry({
    status: params.status,
    hoursCredited: params.hoursCredited,
    rules: params.rules,
    event: params.event,
    requiresReason: params.actionType === 'reject_hours' || params.actionType === 'correct_hours',
    reason: params.reason,
  });
  if (!localValidation.valid) {
    throw new Error(localValidation.error || 'Invalid service hours entry.');
  }

  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) {
    return {
      normalizedHours: localValidation.normalizedHours,
      requireApproval: params.rules.requireApproval,
    };
  }

  try {
    const resp = await fetch('/api/hours/validate-action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        actionType: params.actionType,
        eventId: params.eventId,
        status: params.status,
        hoursCredited: params.hoursCredited,
        reason: params.reason,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { normalizedHours?: number; requireApproval?: boolean };
      return {
        normalizedHours: Number(data.normalizedHours ?? localValidation.normalizedHours),
        requireApproval: Boolean(data.requireApproval ?? params.rules.requireApproval),
      };
    }
    if (resp.status === 400 || resp.status === 401 || resp.status === 403 || resp.status === 429) {
      const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Server rejected service hours entry.');
    }
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('rejected') ||
        err.message.includes('limit') ||
        err.message.includes('reason') ||
        err.message.includes('Too many'))
    ) {
      throw err;
    }
  }

  return {
    normalizedHours: localValidation.normalizedHours,
    requireApproval: params.rules.requireApproval,
  };
}

function buildCompactVolunteerRollup(
  volunteer: VolunteerProfile,
  attendance: AttendanceRecord[],
  rules: ServiceHoursRulesConfig,
  adjustmentHours?: number
) {
  const dash = computeVolunteerHoursDashboard({
    volunteer,
    attendance,
    rules,
    adjustmentHours,
  });
  return {
    attendanceHours: dash.attendanceHours,
    adjustmentHours: dash.adjustmentHours,
    eventsAttendedCount: dash.eventsAttended,
    verifiedHourRecords: dash.allNormalizedRecords
      .filter((r) => r.resolvedVerificationStatus === 'Approved' && r.eligibleForCredit)
      .slice(0, 40)
      .map((r) => ({
        eventTitle: String(r.eventTitle || 'NSS Activity').slice(0, 180),
        eventDate: String(r.eventDate || '').slice(0, 30),
        status: r.status,
        hoursCredited: r.effectiveApprovedHours,
      })),
  };
}

export async function saveAttendanceRecord(params: {
  eventId: string;
  eventTitle: string;
  eventCategory?: string;
  eventDate: string;
  uid: string;
  volunteerId?: string;
  volunteerName: string;
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  markedBy: string;
  actorUid?: string;
  actorEmail?: string;
  actorRole?: UserRole;
  correctionReason?: string;
  volunteer?: VolunteerProfile;
  event?: NssEvent | null;
  rules?: ServiceHoursRulesConfig;
  allAttendance?: AttendanceRecord[];
}): Promise<AttendanceRecord> {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : await fetchServiceHoursRules();
  const attId = `${params.eventId}_${params.uid}`;
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    const existingData =
      (params.allAttendance || []).find(
        (a) => a.id === attId || (a.eventId === params.eventId && a.uid === params.uid)
      ) || null;
    const existingResolvedStatus = existingData ? resolveAttendanceVerificationStatus(existingData) : null;
    const isModifyingApproved =
      Boolean(existingData) &&
      existingResolvedStatus === 'Approved' &&
      (existingData?.status !== params.status || Number(existingData?.hoursCredited || 0) !== Number(params.hoursCredited));

    const localValidation = validateServiceHourEntry({
      status: params.status,
      hoursCredited: params.hoursCredited,
      rules,
      event: params.event,
      requiresReason: isModifyingApproved,
      reason: params.correctionReason,
    });
    if (!localValidation.valid) {
      throw new Error(localValidation.error || 'Invalid service hours entry.');
    }

    const normalizedHours = localValidation.normalizedHours;
    const eligible = isRecordEligibleForHours({ status: params.status }, rules);
    const verificationStatus = isModifyingApproved
      ? 'Approved'
      : eligible && rules.requireApproval
        ? 'Pending'
        : 'Approved';

    const resolvedActorUid = params.actorUid || params.markedBy;
    const resolvedActorEmail = params.actorEmail || params.markedBy;
    const resolvedActorRole: UserRole = params.actorRole || (getInMemoryPortalRole() === 'superadmin' ? 'super_admin' : 'admin');
    const resolvedCategory =
      params.eventCategory || params.event?.activityCategory || existingData?.eventCategory || 'General NSS Service';
    const nowIso = new Date().toISOString();

    const updatedRecord: AttendanceRecord = {
      id: attId,
      eventId: params.eventId,
      eventTitle: params.eventTitle,
      eventCategory: resolvedCategory,
      eventDate: params.eventDate,
      uid: params.uid,
      volunteerId: params.volunteerId || '',
      volunteerName: params.volunteerName,
      status: params.status,
      hoursCredited: normalizedHours,
      verificationStatus,
      verifiedBy: verificationStatus === 'Approved' ? resolvedActorUid : existingData?.verifiedBy,
      verifiedByName: verificationStatus === 'Approved' ? resolvedActorEmail : existingData?.verifiedByName,
      verifiedAt: verificationStatus === 'Approved' ? nowIso : existingData?.verifiedAt,
      isCorrected: isModifyingApproved ? true : existingData?.isCorrected,
      lastCorrectionReason: isModifyingApproved ? params.correctionReason?.trim() : existingData?.lastCorrectionReason,
      markedBy: params.markedBy,
    };

    await portalFetch(`${portalBase}/attendance/${encodeURIComponent(attId)}`, {
      method: 'PUT',
      body: JSON.stringify(updatedRecord),
    });

    const auditAction = isModifyingApproved
      ? 'HOURS_CORRECTED'
      : verificationStatus === 'Approved' && existingResolvedStatus !== 'Approved' && eligible
        ? 'HOURS_APPROVED'
        : 'ATTENDANCE_RECORDED';

    await portalFetch(`${portalBase}/hourAuditLogs`, {
      method: 'POST',
      body: JSON.stringify(
        buildAuditLogDraft({
          targetUid: params.uid,
          volunteerDocId: params.volunteer?.id,
          volunteerId: params.volunteerId || params.volunteer?.volunteerId,
          volunteerName: params.volunteerName,
          eventId: params.eventId,
          eventTitle: params.eventTitle,
          action: auditAction,
          previousStatus: existingData ? `${existingData.status}/${existingResolvedStatus}` : undefined,
          newStatus: `${params.status}/${verificationStatus}`,
          previousHours: existingData ? Number(existingData.hoursCredited || 0) : 0,
          newHours: normalizedHours,
          reason:
            params.correctionReason?.trim() ||
            (verificationStatus === 'Pending'
              ? 'Attendance recorded; awaiting officer verification'
              : 'Attendance recorded under unit rules'),
          performedByUid: resolvedActorUid,
          performedByEmail: resolvedActorEmail,
          performedByRole: resolvedActorRole,
        })
      ),
    }).catch(() => {});

    if (params.volunteer) {
      const merged = [
        ...(params.allAttendance || []).filter((a) => a.id !== attId && !(a.eventId === params.eventId && a.uid === params.uid)),
        updatedRecord,
      ];
      const rollup = buildCompactVolunteerRollup(params.volunteer, merged, rules);
      await portalFetch(`${portalBase}/volunteers/${encodeURIComponent(params.volunteer.id)}`, {
        method: 'PUT',
        body: JSON.stringify(rollup),
      }).catch(() => {});
      if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
        const publicPayload = buildPublicVolunteerHoursPayload({
          volunteer: { ...params.volunteer, ...rollup },
          attendance: merged,
          rules,
        });
        await portalFetch(
          `${portalBase}/publicVolunteerHours/${encodeURIComponent(publicPayload.volunteerId)}`,
          { method: 'PUT', body: JSON.stringify(publicPayload) }
        ).catch(() => {});
      }
    }
    return updatedRecord;
  }

  const ref = doc(db, 'attendance', attId);

  try {
    const existingSnap = await getDoc(ref);
    const existingData = existingSnap.exists() ? (existingSnap.data() as Omit<AttendanceRecord, 'id'>) : null;
    const existingResolvedStatus = existingData ? resolveAttendanceVerificationStatus(existingData) : null;

    const isModifyingApproved =
      Boolean(existingData) &&
      existingResolvedStatus === 'Approved' &&
      (existingData?.status !== params.status || Number(existingData?.hoursCredited || 0) !== Number(params.hoursCredited));

    const actionType = isModifyingApproved ? 'correct_hours' : 'record_attendance';
    const { normalizedHours, requireApproval } = await validateActionWithBackend({
      actionType,
      eventId: params.eventId,
      status: params.status,
      hoursCredited: params.hoursCredited,
      reason: params.correctionReason,
      rules,
      event: params.event,
    });

    const eligible = isRecordEligibleForHours({ status: params.status }, rules);
    const verificationStatus = isModifyingApproved
      ? 'Approved'
      : eligible && requireApproval
        ? 'Pending'
        : 'Approved';

    const resolvedActorUid = params.actorUid || auth.currentUser?.uid || params.markedBy;
    const resolvedActorEmail = params.actorEmail || auth.currentUser?.email || params.markedBy;
    const resolvedActorRole: UserRole = params.actorRole || 'programme_officer';
    const resolvedCategory =
      params.eventCategory || params.event?.activityCategory || existingData?.eventCategory || 'General NSS Service';

    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);

    if (existingData) {
      batch.update(ref, {
        eventCategory: resolvedCategory,
        status: params.status,
        hoursCredited: normalizedHours,
        verificationStatus,
        ...(verificationStatus === 'Approved'
          ? {
              verifiedBy: resolvedActorUid,
              verifiedByName: resolvedActorEmail,
              verifiedAt: nowIso,
            }
          : {}),
        ...(isModifyingApproved && params.correctionReason
          ? {
              isCorrected: true,
              lastCorrectionReason: params.correctionReason.trim(),
              verificationNote: params.correctionReason.trim(),
            }
          : {}),
        markedBy: params.markedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        eventId: params.eventId,
        eventTitle: params.eventTitle,
        eventCategory: resolvedCategory,
        eventDate: params.eventDate,
        uid: params.uid,
        volunteerId: params.volunteerId || '',
        volunteerName: params.volunteerName,
        status: params.status,
        hoursCredited: normalizedHours,
        verificationStatus,
        ...(verificationStatus === 'Approved'
          ? {
              verifiedBy: resolvedActorUid,
              verifiedByName: resolvedActorEmail,
              verifiedAt: nowIso,
            }
          : {}),
        markedBy: params.markedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedRecord: AttendanceRecord = {
      id: attId,
      eventId: params.eventId,
      eventTitle: params.eventTitle,
      eventCategory: resolvedCategory,
      eventDate: params.eventDate,
      uid: params.uid,
      volunteerId: params.volunteerId || '',
      volunteerName: params.volunteerName,
      status: params.status,
      hoursCredited: normalizedHours,
      verificationStatus,
      verifiedBy: verificationStatus === 'Approved' ? resolvedActorUid : existingData?.verifiedBy,
      verifiedByName: verificationStatus === 'Approved' ? resolvedActorEmail : existingData?.verifiedByName,
      verifiedAt: verificationStatus === 'Approved' ? nowIso : existingData?.verifiedAt,
      isCorrected: isModifyingApproved ? true : existingData?.isCorrected,
      lastCorrectionReason: isModifyingApproved ? params.correctionReason?.trim() : existingData?.lastCorrectionReason,
      markedBy: params.markedBy,
    };

    const auditAction = isModifyingApproved
      ? 'HOURS_CORRECTED'
      : verificationStatus === 'Approved' && existingResolvedStatus !== 'Approved' && eligible
        ? 'HOURS_APPROVED'
        : 'ATTENDANCE_RECORDED';

    const didStateChange =
      !existingData ||
      existingData.status !== params.status ||
      Number(existingData.hoursCredited || 0) !== normalizedHours ||
      existingResolvedStatus !== verificationStatus;

    if (didStateChange) {
      batch.set(doc(db, 'hourAuditLogs', makeId('audit')), {
        ...buildAuditLogDraft({
          targetUid: params.uid,
          volunteerDocId: params.volunteer?.id,
          volunteerId: params.volunteerId || params.volunteer?.volunteerId,
          volunteerName: params.volunteerName,
          eventId: params.eventId,
          eventTitle: params.eventTitle,
          action: auditAction,
          previousStatus: existingData ? `${existingData.status}/${existingResolvedStatus}` : undefined,
          newStatus: `${params.status}/${verificationStatus}`,
          previousHours: existingData ? Number(existingData.hoursCredited || 0) : 0,
          newHours: normalizedHours,
          reason:
            params.correctionReason?.trim() ||
            (verificationStatus === 'Pending'
              ? 'Attendance recorded; awaiting officer verification'
              : 'Attendance recorded under unit rules'),
          performedByUid: resolvedActorUid,
          performedByEmail: resolvedActorEmail,
          performedByRole: resolvedActorRole,
        }),
        createdAt: serverTimestamp(),
      });
    }

    if (params.volunteer) {
      const merged = [
        ...(params.allAttendance || []).filter((a) => a.id !== attId && !(a.eventId === params.eventId && a.uid === params.uid)),
        updatedRecord,
      ];
      const rollup = buildCompactVolunteerRollup(params.volunteer, merged, rules);
      batch.update(doc(db, 'volunteers', params.volunteer.id), {
        ...rollup,
        updatedAt: serverTimestamp(),
      });
      if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
        const publicPayload = buildPublicVolunteerHoursPayload({
          volunteer: { ...params.volunteer, ...rollup },
          attendance: merged,
          rules,
        });
        batch.set(doc(db, 'publicVolunteerHours', publicPayload.volunteerId), {
          ...publicPayload,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return updatedRecord;
  } catch (err) {
    if (err instanceof Error && (err.message.includes('limit') || err.message.includes('reason') || err.message.includes('Number'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `attendance/${attId}`);
  }
}

export async function verifyAttendanceHoursRecord(params: {
  record: AttendanceRecord;
  decision: 'Approve' | 'Reject' | 'Correct';
  hoursCredited?: number;
  status?: 'Present' | 'Absent' | 'Excused';
  reason?: string;
  event?: NssEvent | null;
  volunteer?: VolunteerProfile | null;
  allAttendance: AttendanceRecord[];
  rules?: ServiceHoursRulesConfig;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
}): Promise<AttendanceRecord> {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : await fetchServiceHoursRules();
  const targetStatus = params.status || params.record.status;
  const targetHours =
    params.decision === 'Reject'
      ? 0
      : params.hoursCredited !== undefined
        ? Number(params.hoursCredited)
        : Number(params.record.hoursCredited || 0);

  const actionType =
    params.decision === 'Approve'
      ? 'approve_hours'
      : params.decision === 'Reject'
        ? 'reject_hours'
        : 'correct_hours';

  const portalBase = resolvePortalCmsBase();
  const { normalizedHours } = await validateActionWithBackend({
    actionType,
    eventId: params.record.eventId,
    status: targetStatus,
    hoursCredited: targetHours,
    reason: params.reason,
    rules,
    event: params.event,
  });

  const newVerificationStatus = params.decision === 'Reject' ? 'Rejected' : 'Approved';
  const prevResolved = resolveAttendanceVerificationStatus(params.record);
  const nowIso = new Date().toISOString();
  const cleanReason = String(params.reason || '').trim();
  const isCorrection = params.decision === 'Correct' || (prevResolved === 'Approved' && params.decision === 'Approve');

  if (portalBase) {
    const updatedRecord: AttendanceRecord = {
      ...params.record,
      status: targetStatus,
      hoursCredited: normalizedHours,
      verificationStatus: newVerificationStatus,
      verifiedBy: params.actorUid,
      verifiedByName: params.actorEmail,
      verifiedAt: nowIso,
      verificationNote:
        cleanReason ||
        (newVerificationStatus === 'Approved'
          ? 'Verified and approved by NSS officer'
          : 'Rejected by NSS officer'),
      isCorrected: isCorrection || params.record.isCorrected,
      lastCorrectionReason: isCorrection && cleanReason ? cleanReason : params.record.lastCorrectionReason,
    };

    await portalFetch(`${portalBase}/attendance/${encodeURIComponent(params.record.id)}`, {
      method: 'PUT',
      body: JSON.stringify(updatedRecord),
    });

    const auditAction =
      params.decision === 'Reject'
        ? 'HOURS_REJECTED'
        : params.decision === 'Correct'
          ? 'HOURS_CORRECTED'
          : 'HOURS_APPROVED';

    await portalFetch(`${portalBase}/hourAuditLogs`, {
      method: 'POST',
      body: JSON.stringify(
        buildAuditLogDraft({
          targetUid: params.record.uid,
          volunteerDocId: params.volunteer?.id,
          volunteerId: params.record.volunteerId || params.volunteer?.volunteerId,
          volunteerName: params.record.volunteerName,
          eventId: params.record.eventId,
          eventTitle: params.record.eventTitle,
          action: auditAction,
          previousStatus: `${params.record.status}/${prevResolved}`,
          newStatus: `${targetStatus}/${newVerificationStatus}`,
          previousHours: Number(params.record.hoursCredited || 0),
          newHours: normalizedHours,
          reason:
            cleanReason ||
            (params.decision === 'Approve' ? 'Approved after attendance review' : 'Updated by NSS officer'),
          performedByUid: params.actorUid,
          performedByEmail: params.actorEmail,
          performedByRole: params.actorRole,
        })
      ),
    }).catch(() => {});

    if (params.volunteer) {
      const merged = [
        ...params.allAttendance.filter((a) => a.id !== params.record.id),
        updatedRecord,
      ];
      const rollup = buildCompactVolunteerRollup(params.volunteer, merged, rules);
      await portalFetch(`${portalBase}/volunteers/${encodeURIComponent(params.volunteer.id)}`, {
        method: 'PUT',
        body: JSON.stringify(rollup),
      }).catch(() => {});
      if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
        const publicPayload = buildPublicVolunteerHoursPayload({
          volunteer: { ...params.volunteer, ...rollup },
          attendance: merged,
          rules,
        });
        await portalFetch(
          `${portalBase}/publicVolunteerHours/${encodeURIComponent(publicPayload.volunteerId)}`,
          { method: 'PUT', body: JSON.stringify(publicPayload) }
        ).catch(() => {});
      }
    }
    return updatedRecord;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'attendance', params.record.id), {
    status: targetStatus,
    hoursCredited: normalizedHours,
    verificationStatus: newVerificationStatus,
    verifiedBy: params.actorUid,
    verifiedByName: params.actorEmail,
    verifiedAt: nowIso,
    verificationNote:
      cleanReason ||
      (newVerificationStatus === 'Approved' ? 'Verified and approved by NSS officer' : 'Rejected by NSS officer'),
    ...(isCorrection
      ? {
          isCorrected: true,
          ...(cleanReason ? { lastCorrectionReason: cleanReason } : {}),
        }
      : {}),
    updatedAt: serverTimestamp(),
  });

  const updatedRecord: AttendanceRecord = {
    ...params.record,
    status: targetStatus,
    hoursCredited: normalizedHours,
    verificationStatus: newVerificationStatus,
    verifiedBy: params.actorUid,
    verifiedByName: params.actorEmail,
    verifiedAt: nowIso,
    verificationNote: cleanReason || params.record.verificationNote,
    isCorrected: isCorrection || params.record.isCorrected,
    lastCorrectionReason: isCorrection && cleanReason ? cleanReason : params.record.lastCorrectionReason,
  };

  const auditAction =
    params.decision === 'Reject'
      ? 'HOURS_REJECTED'
      : params.decision === 'Correct'
        ? 'HOURS_CORRECTED'
        : 'HOURS_APPROVED';

  batch.set(doc(db, 'hourAuditLogs', makeId('audit')), {
    ...buildAuditLogDraft({
      targetUid: params.record.uid,
      volunteerDocId: params.volunteer?.id,
      volunteerId: params.record.volunteerId || params.volunteer?.volunteerId,
      volunteerName: params.record.volunteerName,
      eventId: params.record.eventId,
      eventTitle: params.record.eventTitle,
      action: auditAction,
      previousStatus: `${params.record.status}/${prevResolved}`,
      newStatus: `${targetStatus}/${newVerificationStatus}`,
      previousHours: Number(params.record.hoursCredited || 0),
      newHours: normalizedHours,
      reason:
        cleanReason ||
        (params.decision === 'Approve'
          ? 'Approved after attendance review'
          : 'Updated by NSS officer'),
      performedByUid: params.actorUid,
      performedByEmail: params.actorEmail,
      performedByRole: params.actorRole,
    }),
    createdAt: serverTimestamp(),
  });

  if (params.volunteer) {
    const merged = [
      ...params.allAttendance.filter((a) => a.id !== params.record.id),
      updatedRecord,
    ];
    const rollup = buildCompactVolunteerRollup(params.volunteer, merged, rules);
    batch.update(doc(db, 'volunteers', params.volunteer.id), {
      ...rollup,
      updatedAt: serverTimestamp(),
    });
    if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
      const publicPayload = buildPublicVolunteerHoursPayload({
        volunteer: { ...params.volunteer, ...rollup },
        attendance: merged,
        rules,
      });
      batch.set(doc(db, 'publicVolunteerHours', publicPayload.volunteerId), {
        ...publicPayload,
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return updatedRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `attendance/${params.record.id}`);
  }
}

export async function bulkApproveAttendanceRecords(params: {
  records: AttendanceRecord[];
  allAttendance: AttendanceRecord[];
  volunteersByUid: Map<string, VolunteerProfile>;
  rules?: ServiceHoursRulesConfig;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
}): Promise<AttendanceRecord[]> {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : await fetchServiceHoursRules();
  const pendingTargets = params.records.filter(
    (r) => resolveAttendanceVerificationStatus(r) === 'Pending' && isRecordEligibleForHours(r, rules)
  );
  if (pendingTargets.length === 0) return [];

  const updatedList: AttendanceRecord[] = [];
  for (const record of pendingTargets) {
    const vol = params.volunteersByUid.get(record.uid) || null;
    const updated = await verifyAttendanceHoursRecord({
      record,
      decision: 'Approve',
      hoursCredited: record.hoursCredited,
      reason: 'Bulk verified and approved by NSS officer',
      volunteer: vol,
      allAttendance: [
        ...params.allAttendance.filter((a) => !updatedList.some((u) => u.id === a.id)),
        ...updatedList,
      ],
      rules,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
    });
    updatedList.push(updated);
  }
  return updatedList;
}

export async function updateVolunteerAdjustmentHours(params: {
  volunteer: VolunteerProfile;
  attendance: AttendanceRecord[];
  newAdjustmentHours: number;
  reason: string;
  rules?: ServiceHoursRulesConfig;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
}): Promise<void> {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 5 || cleanReason.length > 400) {
    throw new Error('Please provide a clear audit reason (5–400 characters) for adjustment hours.');
  }
  const safeHours = Number(params.newAdjustmentHours);
  if (!Number.isFinite(safeHours) || safeHours < 0 || safeHours > 1000) {
    throw new Error('Adjustment hours must be between 0 and 1000.');
  }
  const roundedHours = Math.round(safeHours * 100) / 100;
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : await fetchServiceHoursRules();
  const rollup = buildCompactVolunteerRollup(params.volunteer, params.attendance, rules, roundedHours);
  const previousAdjustment = Number(params.volunteer.adjustmentHours || 0);

  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/volunteers/${encodeURIComponent(params.volunteer.id)}`, {
      method: 'PUT',
      body: JSON.stringify(rollup),
    });
    if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
      const publicPayload = buildPublicVolunteerHoursPayload({
        volunteer: { ...params.volunteer, ...rollup },
        attendance: params.attendance,
        rules,
        adjustmentHoursOverride: roundedHours,
      });
      await portalFetch(
        `${portalBase}/publicVolunteerHours/${encodeURIComponent(publicPayload.volunteerId)}`,
        { method: 'PUT', body: JSON.stringify(publicPayload) }
      ).catch(() => {});
    }
    await portalFetch(`${portalBase}/hourAuditLogs`, {
      method: 'POST',
      body: JSON.stringify(
        buildAuditLogDraft({
          targetUid: params.volunteer.uid || params.volunteer.volunteerId,
          volunteerDocId: params.volunteer.id,
          volunteerId: params.volunteer.volunteerId,
          volunteerName: params.volunteer.fullName,
          action: 'ADJUSTMENT_UPDATED',
          previousHours: previousAdjustment,
          newHours: roundedHours,
          reason: cleanReason,
          performedByUid: params.actorUid,
          performedByEmail: params.actorEmail,
          performedByRole: params.actorRole,
        })
      ),
    }).catch(() => {});
    return;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'volunteers', params.volunteer.id), {
    ...rollup,
    updatedAt: serverTimestamp(),
  });

  if (isValidVolunteerLookupId(params.volunteer.volunteerId)) {
    const publicPayload = buildPublicVolunteerHoursPayload({
      volunteer: { ...params.volunteer, ...rollup },
      attendance: params.attendance,
      rules,
      adjustmentHoursOverride: roundedHours,
    });
    batch.set(doc(db, 'publicVolunteerHours', publicPayload.volunteerId), {
      ...publicPayload,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'hourAuditLogs', makeId('audit')), {
    ...buildAuditLogDraft({
      targetUid: params.volunteer.uid || params.volunteer.volunteerId,
      volunteerDocId: params.volunteer.id,
      volunteerId: params.volunteer.volunteerId,
      volunteerName: params.volunteer.fullName,
      action: 'ADJUSTMENT_UPDATED',
      previousHours: previousAdjustment,
      newHours: roundedHours,
      reason: cleanReason,
      performedByUid: params.actorUid,
      performedByEmail: params.actorEmail,
      performedByRole: params.actorRole,
    }),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `volunteers/${params.volunteer.id}`);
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
  const portalBase = resolvePortalCmsBase();
  const year = new Date().getFullYear();

  if (portalBase) {
    const certificateId = formatCertificateId(year, Math.floor(1000 + Math.random() * 8999));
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
    };
    await portalFetch(`${portalBase}/certificates/${encodeURIComponent(certificateId)}`, {
      method: 'PUT',
      body: JSON.stringify(fullCert),
    });
    const publicVerification = toPublicCertificateVerification({ id: certificateId, ...fullCert });
    await portalFetch(
      `${portalBase}/certificateVerifications/${encodeURIComponent(certificateId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(publicVerification),
      }
    );
    return certificateId;
  }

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

      return certificateId;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'certificates');
  }
}

export async function revokeCertificate(certificateId: string, reason: string): Promise<void> {
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/certificates/${encodeURIComponent(certificateId)}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Revoked', revokedReason: reason.trim() }),
    });
    await portalFetch(
      `${portalBase}/certificateVerifications/${encodeURIComponent(certificateId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ status: 'Revoked', revokedReason: reason.trim() }),
      }
    );
    return;
  }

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
  const portalBase = resolvePortalCmsBase();
  if (portalBase) {
    await portalFetch(`${portalBase}/contactMessages/${encodeURIComponent(msgId)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    return;
  }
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
