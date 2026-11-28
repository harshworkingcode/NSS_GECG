import React, { useRef, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { submitVolunteerApplication, trackApplicationByRef } from '../firebase/services';
import type { ApplicationTracker } from '../types/nss';
import { validateVolunteerApplication } from '../utils/validation';

const DEPARTMENTS = [
  'Civil Engineering',
  'Computer Science & Engineering',
  'Electrical Engineering',
  'Electronics & Communication Engineering',
  'Mechanical Engineering',
  'Mining Engineering',
  'Other Department',
];

const SEMESTERS = [
  '1st Semester',
  '2nd Semester',
  '3rd Semester',
  '4th Semester',
  '5th Semester',
  '6th Semester',
  '7th Semester',
  '8th Semester',
];

const INTEREST_OPTIONS = [
  'Blood Donation',
  'Plantation Drives',
  'Cleanliness Campaigns',
  'Health Awareness',
  'Educational Awareness',
  'Road Safety',
  'Environmental Protection',
  'Voter Awareness',
  'Community Development',
  'Media & Documentation',
];

export const VolunteerRegistrationPage: React.FC = () => {
  const { t } = useI18n();
  const { user } = useAuth();

  const [fullName, setFullName] = useState(user?.displayName || '');
  const [studentRegNo, setStudentRegNo] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [academicBatch, setAcademicBatch] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [areasOfInterest, setAreasOfInterest] = useState<string[]>([]);
  const [previousExperience, setPreviousExperience] = useState('');
  const [motivation, setMotivation] = useState('');
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [honeypot, setHoneypot] = useState('');
  const formLoadedAtRef = useRef<number>(Date.now());

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null);

  // Tracker state
  const [trackRef, setTrackRef] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackerResult, setTrackerResult] = useState<ApplicationTracker | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);

  const toggleInterest = (item: string) => {
    setAreasOfInterest((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const payload = {
      fullName,
      studentRegNo,
      rollNo,
      department,
      semester,
      academicBatch,
      mobile,
      email,
      address,
      areasOfInterest,
      previousExperience,
      motivation,
      profilePictureUrl,
      consentAccepted,
    };
    const valErrors = validateVolunteerApplication(payload);
    setErrors(valErrors);
    if (Object.keys(valErrors).length > 0) return;

    setSubmitting(true);
    try {
      const ref = await submitVolunteerApplication(
        payload,
        user?.emailVerified ? user.uid : '',
        { honeypot, formLoadedAt: formLoadedAtRef.current }
      );
      setReferenceNumber(ref);
      setTrackRef(ref);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackRef.trim()) return;
    setTracking(true);
    setTrackNotFound(false);
    setTrackError(null);
    setTrackerResult(null);
    try {
      const res = await trackApplicationByRef(trackRef);
      if (res) {
        setTrackerResult(res);
      } else {
        setTrackNotFound(true);
      }
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : t.register.trackNotFound);
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.register.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.register.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Application Form */}
        <div className="lg:col-span-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.register.formSectionTitle}
            </h2>

            {referenceNumber ? (
              <div className="mt-6 bg-emerald-50 border border-emerald-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-900">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700" aria-hidden="true" />
                  <h3 className="font-heading text-lg font-bold">{t.register.successTitle}</h3>
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  {t.register.successRefLabel}
                </p>
                <p className="font-mono text-2xl font-bold text-[#14213D] tabular-nums bg-white border border-emerald-200 rounded-lg px-4 py-3 inline-block">
                  {referenceNumber}
                </p>
                <p className="text-sm text-emerald-900 leading-relaxed">
                  {t.register.successInstruction}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReferenceNumber(null);
                    setStudentRegNo('');
                    setRollNo('');
                    setMotivation('');
                    setConsentAccepted(false);
                    setHoneypot('');
                    formLoadedAtRef.current = Date.now();
                  }}
                  className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158]"
                >
                  Submit Another Application
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="reg-website">Website</label>
                  <input
                    id="reg-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>
                {submitError && (
                  <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900">
                    {submitError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-fullname" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.fullName} *
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={errors.fullName ? 'reg-fullname-error' : undefined}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                    />
                    {errors.fullName && (
                      <p id="reg-fullname-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.email} *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'reg-email-error' : undefined}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                    />
                    {errors.email && (
                      <p id="reg-email-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-student-no" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.studentRegNo} *
                    </label>
                    <input
                      id="reg-student-no"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.studentRegNo)}
                      aria-describedby={errors.studentRegNo ? 'reg-student-no-error' : undefined}
                      value={studentRegNo}
                      onChange={(e) => setStudentRegNo(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums"
                    />
                    {errors.studentRegNo && (
                      <p id="reg-student-no-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.studentRegNo}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-roll" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.rollNo} *
                    </label>
                    <input
                      id="reg-roll"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.rollNo)}
                      aria-describedby={errors.rollNo ? 'reg-roll-error' : undefined}
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums"
                    />
                    {errors.rollNo && (
                      <p id="reg-roll-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.rollNo}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="reg-dept" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.department} *
                    </label>
                    <select
                      id="reg-dept"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.department)}
                      aria-describedby={errors.department ? 'reg-dept-error' : undefined}
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white"
                    >
                      <option value="">Select</option>
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    {errors.department && (
                      <p id="reg-dept-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.department}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-sem" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.semester} *
                    </label>
                    <select
                      id="reg-sem"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.semester)}
                      aria-describedby={errors.semester ? 'reg-sem-error' : undefined}
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white"
                    >
                      <option value="">Select</option>
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {errors.semester && (
                      <p id="reg-sem-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.semester}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-batch" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.academicBatch} *
                    </label>
                    <input
                      id="reg-batch"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.academicBatch)}
                      aria-describedby={errors.academicBatch ? 'reg-batch-error' : undefined}
                      placeholder="e.g. 2024-2028"
                      value={academicBatch}
                      onChange={(e) => setAcademicBatch(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums"
                    />
                    {errors.academicBatch && (
                      <p id="reg-batch-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.academicBatch}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-mobile" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.mobile} *
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.mobile)}
                      aria-describedby={errors.mobile ? 'reg-mobile-error' : undefined}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums"
                    />
                    {errors.mobile && (
                      <p id="reg-mobile-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.mobile}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-photo" className="block text-xs font-semibold text-[#14213D] mb-1">
                      {t.register.profilePictureUrl}
                    </label>
                    <input
                      id="reg-photo"
                      type="url"
                      aria-invalid={Boolean(errors.profilePictureUrl)}
                      aria-describedby={errors.profilePictureUrl ? 'reg-photo-error' : undefined}
                      placeholder="https://..."
                      value={profilePictureUrl}
                      onChange={(e) => setProfilePictureUrl(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                    />
                    {errors.profilePictureUrl && (
                      <p id="reg-photo-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                        {errors.profilePictureUrl}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-address" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.register.address} *
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={errors.address ? 'reg-address-error' : undefined}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                  />
                  {errors.address && (
                    <p id="reg-address-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.address}
                    </p>
                  )}
                </div>

                <fieldset aria-describedby={errors.areasOfInterest ? 'reg-interests-error' : undefined}>
                  <legend className="block text-xs font-semibold text-[#14213D] mb-2">
                    {t.register.areasOfInterest} *
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {INTEREST_OPTIONS.map((item) => (
                      <label
                        key={item}
                        className="flex items-center gap-2 p-2.5 border border-slate-200 rounded-md text-xs text-[#252525] cursor-pointer hover:bg-[#F3F5F7]"
                      >
                        <input
                          type="checkbox"
                          checked={areasOfInterest.includes(item)}
                          onChange={() => toggleInterest(item)}
                          className="rounded border-slate-300"
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                  {errors.areasOfInterest && (
                    <p id="reg-interests-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.areasOfInterest}
                    </p>
                  )}
                </fieldset>

                <div>
                  <label htmlFor="reg-exp" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.register.previousExperience}
                  </label>
                  <textarea
                    id="reg-exp"
                    rows={2}
                    value={previousExperience}
                    onChange={(e) => setPreviousExperience(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="reg-motivation" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.register.motivation} *
                  </label>
                  <textarea
                    id="reg-motivation"
                    rows={3}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.motivation)}
                    aria-describedby={errors.motivation ? 'reg-motivation-error' : undefined}
                    value={motivation}
                    onChange={(e) => setMotivation(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm"
                  />
                  {errors.motivation && (
                    <p id="reg-motivation-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.motivation}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-consent" className="flex items-start gap-2.5 text-xs text-[#252525] cursor-pointer">
                    <input
                      id="reg-consent"
                      type="checkbox"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.consentAccepted)}
                      aria-describedby={errors.consentAccepted ? 'reg-consent-error' : undefined}
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>{t.register.consentText}</span>
                  </label>
                  {errors.consentAccepted && (
                    <p id="reg-consent-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.consentAccepted}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-50"
                >
                  {submitting ? t.register.submitting : t.register.submitButton}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Status Tracker Sidebar */}
        <div className="lg:col-span-4">
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6">
            <h2 className="font-heading text-lg font-bold text-[#14213D]">
              {t.register.trackSectionTitle}
            </h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Enter your unique application reference number to verify review progress.
            </p>

            <form onSubmit={handleTrack} className="mt-4 space-y-3">
              <label htmlFor="track-ref-input" className="sr-only">
                {t.register.trackPlaceholder}
              </label>
              <input
                id="track-ref-input"
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.register.trackPlaceholder}
                className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-md text-sm font-mono uppercase"
              />
              <button
                type="submit"
                disabled={tracking}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tracking ? t.common.loading : t.register.trackButton}</span>
              </button>
            </form>

            {trackError && (
              <div className="mt-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950">
                {trackError}
              </div>
            )}

            {trackNotFound && (
              <div className="mt-4 p-3.5 bg-white border border-red-200 rounded-lg text-xs text-[#D71920]">
                {t.register.trackNotFound}
              </div>
            )}

            {trackerResult && (
              <div className="mt-5 bg-white border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Reference</span>
                  <span className="font-mono font-bold text-[#14213D]">
                    {trackerResult.referenceNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">{t.common.status}</span>
                  <span
                    className={`font-semibold ${
                      trackerResult.status === 'Approved'
                        ? 'text-emerald-700'
                        : trackerResult.status === 'Rejected'
                        ? 'text-[#D71920]'
                        : 'text-[#14213D]'
                    }`}
                  >
                    {trackerResult.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Applicant Initials</span>
                  <span className="font-medium text-[#252525]">{trackerResult.applicantInitials}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">{t.register.department}</span>
                  <span className="font-medium text-[#252525] text-right">{trackerResult.department}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Submitted</span>
                  <span className="tabular-nums text-[#252525]">{trackerResult.submittedDate}</span>
                </div>
                {trackerResult.reviewNote && (
                  <div className="pt-2 border-t border-slate-100 text-[#6B7280]">
                    {trackerResult.reviewNote}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
