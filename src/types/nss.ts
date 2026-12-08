export type Language = 'en' | 'hi';

export type UserRole = 'super_admin' | 'admin' | 'programme_officer' | 'volunteer';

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

export type HourVerificationStatus = 'Pending' | 'Approved' | 'Rejected';

export type HourAuditAction =
  | 'ATTENDANCE_RECORDED'
  | 'HOURS_APPROVED'
  | 'HOURS_REJECTED'
  | 'HOURS_CORRECTED'
  | 'ADJUSTMENT_UPDATED'
  | 'RULES_UPDATED';

export interface ServiceHourMilestone {
  id: string;
  label: string;
  labelHi?: string;
  targetHours: number;
}

export interface ServiceHoursRulesConfig {
  maxHoursPerEvent: number;
  defaultEventHours: number;
  eligibleStatuses: Array<'Present' | 'Absent' | 'Excused'>;
  requireApproval: boolean;
  allowPartialHours: boolean;
  officialTargetHours: number | null;
  officialTargetLabel?: string;
  officialTargetLabelHi?: string;
  milestones: ServiceHourMilestone[];
  correctionPolicyNote?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface HourAuditLog {
  id: string;
  targetUid: string;
  volunteerDocId?: string;
  volunteerId?: string;
  volunteerName: string;
  eventId?: string;
  eventTitle?: string;
  action: HourAuditAction;
  previousStatus?: string;
  newStatus?: string;
  previousHours?: number;
  newHours: number;
  reason: string;
  performedByUid: string;
  performedByEmail: string;
  performedByRole: UserRole;
  createdAt?: unknown;
}

export interface ServiceHourFilterState {
  year: string;
  category: string;
  verificationStatus: 'All' | HourVerificationStatus;
  dateFrom: string;
  dateTo: string;
}

export interface VerifiedHourRecord {
  eventId?: string;
  eventTitle: string;
  eventCategory?: string;
  eventDate: string;
  status: 'Present' | 'Absent' | 'Excused' | 'Adjustment';
  hoursCredited: number;
  verificationStatus?: HourVerificationStatus;
  verificationNote?: string;
  verifiedByName?: string;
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
  /** @deprecated Removed redundant individual hours password feature in favor of Firebase Auth UID. Kept optional for legacy docs. */
  hoursAccessKey?: string;
  attendanceHours?: number;
  adjustmentHours?: number;
  eventsAttendedCount?: number;
  verifiedHourRecords?: VerifiedHourRecord[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicVolunteerHoursRecord {
  eventId?: string;
  eventTitle: string;
  eventCategory: string;
  eventDate: string;
  status: 'Present' | 'Absent' | 'Excused' | 'Adjustment';
  hoursCredited: number;
  verificationStatus: HourVerificationStatus;
}

export interface PublicVolunteerHoursLedger {
  volunteerId: string;
  fullName: string;
  department: string;
  batch: string;
  semester: string;
  membershipStatus: MembershipStatus;
  attendanceHours: number;
  adjustmentHours: number;
  totalHours: number;
  pendingHours: number;
  pendingCount: number;
  rejectedCount: number;
  eventsAttendedCount: number;
  lastUpdatedIso: string;
  records: PublicVolunteerHoursRecord[];
  updatedAt?: unknown;
}

export interface NssEvent {
  id: string;
  title: string;
  titleHi?: string;
  description: string;
  descriptionHi?: string;
  category: EventCategory;
  activityCategory?: string;
  allocatedHours?: number;
  maxHours?: number;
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
  eventCategory?: string;
  eventDate: string;
  uid: string;
  volunteerId?: string;
  volunteerName: string;
  status: 'Present' | 'Absent' | 'Excused';
  hoursCredited: number;
  verificationStatus?: HourVerificationStatus;
  verifiedBy?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  verificationNote?: string;
  isCorrected?: boolean;
  lastCorrectionReason?: string;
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
  totalVerifiedHours?: number;
}

export interface VisitorPublicStats {
  totalVisits: number;
  uniqueVisitors: number;
}

export interface VisitorDailyPoint {
  date: string;
  visits: number;
  uniqueSessions: number;
}

export interface VisitorAdminAnalytics extends VisitorPublicStats {
  todayVisits: number;
  todayUniqueVisitors: number;
  last7DaysVisits: number;
  lastVisitAt: string | null;
  role: UserRole | null;
  dailySeries: VisitorDailyPoint[];
  metricDefinitions: {
    totalVisits: string;
    uniqueVisitors: string;
    deduplicationWindowMinutes: number;
  };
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

export type LatestUpdateCategory = 'Announcement' | 'UpcomingEvent';
export type LatestUpdatePublishStatus = 'Published' | 'Draft' | 'Archived';

export interface LatestUpdateItem {
  id: string;
  title: string;
  titleHi?: string;
  summary: string;
  summaryHi?: string;
  category: LatestUpdateCategory;
  publishedDate: string;
  expiryDate?: string;
  priority: number;
  pinned: boolean;
  publishStatus: LatestUpdatePublishStatus;
  venue?: string;
  eventTime?: string;
  actionUrl?: string;
  attachmentUrl?: string;
  actionLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BlogPublishStatus = 'Draft' | 'Published' | 'Scheduled';

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  excerpt: string;
  excerptHi?: string;
  content: string;
  contentHi?: string;
  category: string;
  coverImage?: string;
  authorName: string;
  authorRole?: string;
  publishedDate: string;
  scheduledPublishAt?: string;
  readingTimeMinutes: number;
  seoTitle?: string;
  seoDescription?: string;
  publishStatus: BlogPublishStatus;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItem {
  id: string;
  question: string;
  questionHi?: string;
  answer: string;
  answerHi?: string;
  category: string;
  displayOrder: number;
  publishStatus: 'Published' | 'Draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MerchandiseOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type MerchandisePaymentStatus =
  | 'Unpaid'
  | 'Pending Verification'
  | 'Paid (Verified)'
  | 'COD Pending'
  | 'COD Collected'
  | 'Failed'
  | 'Refunded';

export interface MerchandiseProduct {
  id: string;
  slug: string;
  name: string;
  nameHi?: string;
  category: string;
  description: string;
  descriptionHi?: string;
  images: string[];
  priceINR: number;
  sizes: string[];
  colors: string[];
  variantStock?: Record<string, number>;
  totalStock: number;
  active: boolean;
  featured: boolean;
  allowCod: boolean;
  badgeText?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeEnabled: boolean;
  testMode: boolean;
  codEnabled: boolean;
  shippingFeeINR: number;
  freeShippingThresholdINR: number;
  supportEmail: string;
  supportPhone: string;
}

export interface MerchandiseOrderItem {
  productId: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceINR: number;
  lineTotalINR: number;
  imageUrl?: string;
}

export interface MerchandiseOrder {
  id: string;
  orderNumber: string;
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
  orderStatus: MerchandiseOrderStatus;
  trackingCarrier?: string;
  trackingNote?: string;
  pricingVerifiedByServer: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchandiseOrderTracker {
  orderNumber: string;
  customerInitials: string;
  orderStatus: MerchandiseOrderStatus;
  paymentStatus: MerchandisePaymentStatus;
  totalINR: number;
  itemCount: number;
  submittedDate: string;
  trackingCarrier?: string;
  trackingNote?: string;
}

export interface HeroSlideItem {
  id: string;
  imageUrl: string;
  altText: string;
  altTextHi?: string;
  focalPoint?: 'center' | 'top';
  displayOrder: number;
  active: boolean;
}

export type ObjectiveIconKey =
  | 'community'
  | 'needs'
  | 'civic'
  | 'knowledge'
  | 'leadership'
  | 'democracy'
  | 'outreach';

export interface NssObjectiveItem {
  id: string;
  icon: ObjectiveIconKey;
  imageUrl?: string;
  title: string;
  titleHi: string;
  description: string;
  descriptionHi: string;
  displayOrder: number;
}

export interface CollaboratorItem {
  id: string;
  name: string;
  nameHi?: string;
  logoUrl: string;
  websiteUrl?: string;
  description?: string;
  descriptionHi?: string;
  displayOrder: number;
  active: boolean;
}

export type VoiceContributorType = 'Volunteer' | 'Office Bearer' | 'Programme Officer' | 'Faculty';

export interface ProfessorMessageItem {
  id: string;
  fullName: string;
  designation: string;
  designationHi?: string;
  department: string;
  departmentHi?: string;
  contributorType?: VoiceContributorType;
  photoUrl: string;
  quote: string;
  quoteHi?: string;
  displayOrder: number;
  published: boolean;
  consentApproved?: boolean;
}

export interface HeroSlidesDoc {
  slides: HeroSlideItem[];
}

export interface ObjectivesDoc {
  items: NssObjectiveItem[];
}

export interface CollaboratorsDoc {
  items: CollaboratorItem[];
}

export interface ProfessorMessagesDoc {
  items: ProfessorMessageItem[];
}
