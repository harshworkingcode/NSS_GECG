export type Language = 'en' | 'hi';

export type UserRole = 'super_admin' | 'admin' | 'programme_officer' | 'volunteer';

export type ApplicationStatus = 'Pending' | 'Under Review' | 'Approved' | 'Rejected';

export type MembershipStatus = 'Active' | 'Suspended' | 'Alumni' | 'Inactive';

export type EventCategory = 'Upcoming' | 'Ongoing' | 'Completed';

export type PublishStatus = 'Published' | 'Draft' | 'Cancelled';

export type NoticeCategory = 'Important' | 'Event' | 'Circular' | 'Instructions' | 'General';

export type CertificateStatus = 'Valid' | 'Revoked';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  volunteerDocId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminRoleRecord {
  id: string;
  uid: string;
  email: string;
  role: 'super_admin' | 'admin' | 'programme_officer';
  assignedBy: string;
  createdAt?: unknown;
}

export interface VolunteerApplication {
  id: string;
  referenceNumber: string;
  applicantUid?: string;
  fullName: string;
  studentRegNo: string;
  rollNo: string;
  department: string;
  semester: string;
  academicBatch: string;
  mobile: string;
  email: string;
  address: string;
  areasOfInterest: string[];
  previousExperience?: string;
  motivation: string;
  profilePictureUrl?: string;
  consentAccepted: boolean;
  status: ApplicationStatus;
  reviewNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApplicationTracker {
  referenceNumber: string;
  applicantInitials: string;
  department: string;
  status: ApplicationStatus;
  reviewNote?: string;
  submittedDate: string;
}

export interface VolunteerProfile {
  id: string;
  uid?: string;
  volunteerId: string;
  fullName: string;
  studentRegNo: string;
  rollNo: string;
  department: string;
  batch: string;
  semester: string;
  photoUrl?: string;
  email: string;
  mobile: string;
  address?: string;
  areasOfInterest?: string[];
  membershipStatus: MembershipStatus;
  joinedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NssEvent {
  id: string;
  title: string;
  titleHi?: string;
  description: string;
  descriptionHi?: string;
  category: EventCategory;
  coverImage?: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  registrationDeadline: string;
  registrationCapacity: number;
  eligibility?: string;
  organisingTeam?: string;
  instructions?: string;
  publishStatus: PublishStatus;
  registrationStatus: 'Open' | 'Closed' | 'Full';
  reportSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  uid: string;
  volunteerId?: string;
  volunteerName: string;
  department?: string;
  email: string;
  status: 'Registered' | 'Cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  uid: string;
  volunteerId?: string;
  volunteerName: string;
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  markedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NssActivity {
  id: string;
  title: string;
  titleHi?: string;
  category: string;
  date: string;
  venue: string;
  shortDescription: string;
  shortDescriptionHi?: string;
  description: string;
  descriptionHi?: string;
  coverImage?: string;
  galleryImages?: string[];
  participantsCount: number;
  organisingTeam?: string;
  reportUrl?: string;
  publishStatus: 'Published' | 'Draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  titleHi?: string;
  category: string;
  eventDate: string;
  coverImage?: string;
  description?: string;
  publishStatus: 'Published' | 'Draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  albumId: string;
  mediaType: 'image' | 'video';
  url: string;
  caption: string;
  captionHi?: string;
  category: string;
  publishStatus: 'Published' | 'Draft';
  createdAt?: unknown;
}

export interface NssNotice {
  id: string;
  title: string;
  titleHi?: string;
  category: NoticeCategory;
  content: string;
  contentHi?: string;
  date: string;
  attachmentUrl?: string;
  attachmentLabel?: string;
  pinned: boolean;
  publishStatus: 'Published' | 'Draft' | 'Archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Achievement {
  id: string;
  title: string;
  titleHi?: string;
  description: string;
  descriptionHi?: string;
  date: string;
  awardCategory: string;
  recipient?: string;
  associatedEvent?: string;
  imageUrl?: string;
  publishStatus: 'Published' | 'Draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamMember {
  id: string;
  name: string;
  designation: string;
  category: string;
  department: string;
  bio?: string;
  photoUrl?: string;
  email?: string;
  showEmailPublicly: boolean;
  displayOrder: number;
  publishStatus: 'Published' | 'Hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateTemplate {
  id: string;
  name: string;
  certificateType: string;
  bodyText: string;
  logoUrl?: string;
  signatory1Name: string;
  signatory1Title: string;
  signatory1Image?: string;
  signatory2Name?: string;
  signatory2Title?: string;
  signatory2Image?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateRecord {
  id: string;
  certificateId: string;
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
  status: CertificateStatus;
  revokedReason?: string;
  issuedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateVerification {
  certificateId: string;
  certificateType: string;
  recipientName: string;
  eventName: string;
  eventDate?: string;
  issueDate: string;
  issuingOrganisation: string;
  status: CertificateStatus;
  revokedReason?: string;
}

export interface BloodDonorPledge {
  id: string;
  name: string;
  age: number;
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
  contactNumber: string;
  email: string;
  location: string;
  availability: string;
  consentToContact: boolean;
  medicalDisclaimerAccepted: boolean;
  createdAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'Unread' | 'Read' | 'Resolved';
  createdAt?: unknown;
}

export interface SiteStatistics {
  totalVolunteers: number;
  totalActivities: number;
  totalEvents: number;
  communityOutreachInitiatives: number;
  bloodDonationInitiatives: number;
}

export interface SiteContactInfo {
  institutionName: string;
  institutionNameHi: string;
  address: string;
  addressHi: string;
  officialEmail: string;
  contactPhone: string;
  officeHours: string;
  officeHoursHi: string;
  latitude: number;
  longitude: number;
  socialLinks: {
    facebook?: string;
    instagram?: string;
    x?: string;
    youtube?: string;
    linkedin?: string;
  };
}

export interface SiteSettings {
  announcementText: string;
  announcementTextHi: string;
  announcementLink?: string;
  announcementActive: boolean;
  officialLogoUrl?: string;
  collegeSealUrl?: string;
  heroTitle?: string;
  heroTitleHi?: string;
  heroSubtitle?: string;
  heroSubtitleHi?: string;
  aboutUnitIntro?: string;
  aboutUnitIntroHi?: string;
  aboutUnitVision?: string;
  aboutUnitVisionHi?: string;
  aboutUnitMission?: string;
  aboutUnitMissionHi?: string;
}

export interface SiteLegalContent {
  privacyPolicy: string;
  privacyPolicyHi: string;
  termsConditions: string;
  termsConditionsHi: string;
  lastUpdated: string;
}

export interface VolunteerNotification {
  id: string;
  recipientUid: string;
  title: string;
  titleHi?: string;
  message: string;
  messageHi?: string;
  read: boolean;
  createdAt?: unknown;
}
