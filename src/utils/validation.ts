import type { CertificateRecord, CertificateVerification } from '../types/nss';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const VOLUNTEER_ID_PATTERN = /^NSS-GECG-[0-9]{4}-[0-9]{4}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MOBILE_PATTERN = /^[0-9+\-\s()]{10,20}$/;

export const FIELD_LIMITS = {
  fullNameMax: 120,
  studentRegNoMax: 60,
  rollNoMax: 40,
  departmentMax: 100,
  semesterMax: 30,
  batchMax: 30,
  mobileMax: 20,
  emailMax: 160,
  addressMax: 400,
  experienceMax: 1000,
  motivationMax: 1500,
  subjectMax: 180,
  messageMax: 2500,
  urlMax: 500,
} as const;

export function formatVolunteerId(year: number, sequence: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `NSS-GECG-${year}-${padded}`;
}

export function formatCertificateId(year: number, sequence: number): string {
  const padded = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `CERT-GECG-${year}-${padded}`;
}

export function generateApplicationReference(year: number, randomSuffix?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = randomSuffix ?? '';
  if (!suffix) {
    for (let i = 0; i < 6; i += 1) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  }
  return `NSS-APP-${year}-${suffix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`;
}

export function computeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N/A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 8);
}

export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        const id = parsed.pathname.replace('/embed/', '').split('/')[0];
        if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return `https://www.youtube-nocookie.com/embed/${id}`;
        }
      }
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export interface VolunteerApplicationInput {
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
}

export function validateVolunteerApplication(input: VolunteerApplicationInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.fullName.trim();
  if (name.length < 2 || name.length > FIELD_LIMITS.fullNameMax) {
    errors.fullName = 'Full name must be between 2 and 120 characters.';
  }
  if (input.studentRegNo.trim().length < 2 || input.studentRegNo.trim().length > FIELD_LIMITS.studentRegNoMax) {
    errors.studentRegNo = 'Valid student registration number is required.';
  }
  if (input.rollNo.trim().length < 1 || input.rollNo.trim().length > FIELD_LIMITS.rollNoMax) {
    errors.rollNo = 'Roll number is required.';
  }
  if (input.department.trim().length < 2 || input.department.trim().length > FIELD_LIMITS.departmentMax) {
    errors.department = 'Please select your academic department.';
  }
  if (input.semester.trim().length < 1 || input.semester.trim().length > FIELD_LIMITS.semesterMax) {
    errors.semester = 'Please select your current semester.';
  }
  if (input.academicBatch.trim().length < 2 || input.academicBatch.trim().length > FIELD_LIMITS.batchMax) {
    errors.academicBatch = 'Academic batch is required (e.g., 2024-2028).';
  }
  const digits = input.mobile.replace(/\D/g, '');
  if (!MOBILE_PATTERN.test(input.mobile.trim()) || digits.length < 10) {
    errors.mobile = 'Enter a valid 10-digit mobile number.';
  }
  if (!EMAIL_PATTERN.test(input.email.trim()) || input.email.trim().length > FIELD_LIMITS.emailMax) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.address.trim().length < 5 || input.address.trim().length > FIELD_LIMITS.addressMax) {
    errors.address = 'Address must be between 5 and 400 characters.';
  }
  if (!Array.isArray(input.areasOfInterest) || input.areasOfInterest.length === 0) {
    errors.areasOfInterest = 'Select at least one area of service interest.';
  }
  if (input.motivation.trim().length < 10 || input.motivation.trim().length > FIELD_LIMITS.motivationMax) {
    errors.motivation = 'Please explain your motivation in at least 10 characters.';
  }
  if (input.profilePictureUrl && !isSafeUrl(input.profilePictureUrl)) {
    errors.profilePictureUrl = 'Profile picture URL must use http:// or https://.';
  }
  if (!input.consentAccepted) {
    errors.consentAccepted = 'You must accept the volunteer declaration and consent.';
  }
  return errors;
}

export interface BloodDonorInput {
  name: string;
  age: number;
  bloodGroup: string;
  contactNumber: string;
  email: string;
  location: string;
  availability: string;
  consentToContact: boolean;
  medicalDisclaimerAccepted: boolean;
}

const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function validateBloodDonor(input: BloodDonorInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2 || input.name.trim().length > FIELD_LIMITS.fullNameMax) {
    errors.name = 'Full name must be between 2 and 120 characters.';
  }
  if (!Number.isFinite(input.age) || input.age < 18 || input.age > 65) {
    errors.age = 'Voluntary blood donor registration is open for ages 18 to 65.';
  }
  if (!VALID_BLOOD_GROUPS.includes(input.bloodGroup)) {
    errors.bloodGroup = 'Select a valid blood group.';
  }
  const digits = input.contactNumber.replace(/\D/g, '');
  if (!MOBILE_PATTERN.test(input.contactNumber.trim()) || digits.length < 10) {
    errors.contactNumber = 'Enter a valid 10-digit contact number.';
  }
  if (!EMAIL_PATTERN.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.location.trim().length < 2 || input.location.trim().length > 200) {
    errors.location = 'Enter your current city or campus hostel/locality.';
  }
  if (input.availability.trim().length < 2) {
    errors.availability = 'Select your availability.';
  }
  if (!input.consentToContact) {
    errors.consentToContact = 'Consent to be contacted is required.';
  }
  if (!input.medicalDisclaimerAccepted) {
    errors.medicalDisclaimerAccepted = 'You must acknowledge the medical screening disclaimer.';
  }
  return errors;
}

export function validateContactForm(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2 || input.name.trim().length > FIELD_LIMITS.fullNameMax) {
    errors.name = 'Name must be between 2 and 120 characters.';
  }
  if (!EMAIL_PATTERN.test(input.email.trim()) || input.email.trim().length > FIELD_LIMITS.emailMax) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.subject.trim().length < 3 || input.subject.trim().length > FIELD_LIMITS.subjectMax) {
    errors.subject = 'Subject must be between 3 and 180 characters.';
  }
  if (input.message.trim().length < 10 || input.message.trim().length > FIELD_LIMITS.messageMax) {
    errors.message = 'Message must be between 10 and 2500 characters.';
  }
  return errors;
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export function toPublicCertificateVerification(cert: CertificateRecord): CertificateVerification {
  return {
    certificateId: cert.certificateId,
    certificateType: cert.certificateType,
    recipientName: cert.recipientName,
    eventName: cert.eventName,
    eventDate: cert.eventDate,
    issueDate: cert.issueDate,
    issuingOrganisation: cert.issuingOrganisation,
    status: cert.status,
    ...(cert.revokedReason ? { revokedReason: cert.revokedReason } : {}),
  };
}

export function calculateProfileCompletion(profile: {
  fullName?: string;
  volunteerId?: string;
  studentRegNo?: string;
  rollNo?: string;
  department?: string;
  batch?: string;
  semester?: string;
  email?: string;
  mobile?: string;
  address?: string;
  photoUrl?: string;
}): number {
  const fields = [
    profile.fullName,
    profile.volunteerId,
    profile.studentRegNo,
    profile.rollNo,
    profile.department,
    profile.batch,
    profile.semester,
    profile.email,
    profile.mobile,
    profile.address,
    profile.photoUrl,
  ];
  const filled = fields.filter((v) => typeof v === 'string' && v.trim().length > 0).length;
  return Math.round((filled / fields.length) * 100);
}
