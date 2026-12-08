import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, HeartHandshake } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  fetchPublishedActivities,
  fetchPublishedEvents,
  submitBloodDonorPledge,
} from '../firebase/services';
import type { NssActivity, NssEvent } from '../types/nss';
import { validateBloodDonor } from '../utils/validation';
import { SafeImage } from '../components/SafeImage';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const BloodDonationPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const [camps, setCamps] = useState<NssEvent[]>([]);
  const [pastDrives, setPastDrives] = useState<NssActivity[]>([]);

  const [name, setName] = useState('');
  const [age, setAge] = useState('19');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [availability, setAvailability] = useState('Weekends / Campus Hours');
  const [consentToContact, setConsentToContact] = useState(false);
  const [medicalDisclaimerAccepted, setMedicalDisclaimerAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const formLoadedAtRef = useRef<number>(Date.now());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchPublishedEvents().catch(() => []), fetchPublishedActivities().catch(() => [])])
      .then(([evts, acts]) => {
        if (!active) return;
        setCamps(
          evts.filter(
            (e) =>
              e.category !== 'Completed' &&
              `${e.title} ${e.description}`.toLowerCase().includes('blood')
          )
        );
        setPastDrives(acts.filter((a) => a.category === 'Blood Donation'));
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const payload = {
      name,
      age: Number(age),
      bloodGroup,
      contactNumber,
      email,
      location,
      availability,
      consentToContact,
      medicalDisclaimerAccepted,
    };
    const validationErrors = validateBloodDonor(payload);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await submitBloodDonorPledge(payload, {
        honeypot,
        formLoadedAt: formLoadedAtRef.current,
      });
      setSubmitted(true);
      setName('');
      setContactNumber('');
      setEmail('');
      setLocation('');
      setConsentToContact(false);
      setMedicalDisclaimerAccepted(false);
      setHoneypot('');
      formLoadedAtRef.current = Date.now();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.blood.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.blood.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Awareness & Camps */}
        <div className="lg:col-span-6 space-y-8">
          <div className="rounded-xl overflow-hidden border border-slate-200 aspect-[4/3] bg-[#F3F5F7]">
            <SafeImage
              src="/src/assets/images/activity_blood_donation_1795836424318.jpg"
              alt="Voluntary blood donation awareness and registration camp"
              className="w-full h-full object-cover"
            />
          </div>

          <div>
            <h2 className="font-heading text-2xl font-bold text-[#14213D]">
              {t.blood.awarenessTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#252525] leading-relaxed">
              {t.blood.awarenessBody}
            </p>
          </div>

          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6">
            <h3 className="font-heading text-base font-bold text-[#14213D]">
              {t.blood.benefitsTitle}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#252525]">
              {t.blood.benefits.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <HeartHandshake className="w-4 h-4 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Medical Disclaimer */}
          <div className="border border-amber-300 bg-amber-50 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-heading text-sm font-bold text-amber-950">
                  {t.blood.disclaimerTitle}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-amber-900 leading-relaxed">
                  {t.blood.disclaimerBody}
                </p>
              </div>
            </div>
          </div>

          {/* Upcoming & Previous Camps */}
          <div className="space-y-4">
            <h3 className="font-heading text-lg font-bold text-[#14213D]">
              {t.blood.upcomingCampsTitle}
            </h3>
            {camps.length === 0 ? (
              <p className="text-sm text-[#6B7280]">{t.home.noEventsYet}</p>
            ) : (
              <div className="space-y-3">
                {camps.map((c) => (
                  <div key={c.id} className="p-4 border border-slate-200 rounded-lg">
                    <p className="text-xs text-[#D71920] font-semibold tabular-nums">{c.date}</p>
                    <p className="font-heading text-sm font-semibold text-[#14213D] mt-0.5">
                      {pickText(c.title, c.titleHi)}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-1">{c.venue}</p>
                  </div>
                ))}
              </div>
            )}

            {pastDrives.length > 0 && (
              <div className="pt-4 space-y-3">
                <h3 className="font-heading text-lg font-bold text-[#14213D]">
                  {t.blood.previousCampsTitle}
                </h3>
                {pastDrives.map((d) => (
                  <div key={d.id} className="p-4 border border-slate-200 rounded-lg">
                    <p className="text-xs text-[#6B7280] tabular-nums">
                      {d.date} · {d.venue}
                    </p>
                    <p className="font-heading text-sm font-semibold text-[#14213D] mt-0.5">
                      {pickText(d.title, d.titleHi)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Confidential Donor Pledge Form */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.blood.formTitle}
            </h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Donor records are stored confidentially for authorized NSS coordinators only.
            </p>

            {submitted && (
              <div role="status" className="mt-5 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.blood.successMessage}</span>
              </div>
            )}

            {submitError && (
              <div role="alert" className="mt-5 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="donor-website">Website</label>
                <input
                  id="donor-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="donor-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.blood.name} *
                </label>
                <input
                  id="donor-name"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'donor-name-error' : undefined}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.name && (
                  <p id="donor-name-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="donor-age" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.blood.age} *
                  </label>
                  <input
                    id="donor-age"
                    type="number"
                    min={18}
                    max={65}
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.age)}
                    aria-describedby={errors.age ? 'donor-age-error' : undefined}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                  />
                  {errors.age && (
                    <p id="donor-age-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.age}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="donor-group" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.blood.bloodGroup} *
                  </label>
                  <select
                    id="donor-group"
                    required
                    aria-required="true"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="donor-phone" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.blood.contactNumber} *
                  </label>
                  <input
                    id="donor-phone"
                    type="tel"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.contactNumber)}
                    aria-describedby={errors.contactNumber ? 'donor-phone-error' : undefined}
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                  />
                  {errors.contactNumber && (
                    <p id="donor-phone-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.contactNumber}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="donor-email" className="block text-xs font-semibold text-[#14213D] mb-1">
                    {t.blood.email} *
                  </label>
                  <input
                    id="donor-email"
                    type="email"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'donor-email-error' : undefined}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                  />
                  {errors.email && (
                    <p id="donor-email-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="donor-location" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.blood.location} *
                </label>
                <input
                  id="donor-location"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.location)}
                  aria-describedby={errors.location ? 'donor-location-error' : undefined}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.location && (
                  <p id="donor-location-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.location}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="donor-availability" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.blood.availability} *
                </label>
                <input
                  id="donor-availability"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.availability)}
                  aria-describedby={errors.availability ? 'donor-availability-error' : undefined}
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.availability && (
                  <p id="donor-availability-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.availability}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-2">
                <label htmlFor="donor-consent-contact" className="flex items-start gap-2.5 text-xs text-[#252525] cursor-pointer">
                  <input
                    id="donor-consent-contact"
                    type="checkbox"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.consentToContact)}
                    aria-describedby={errors.consentToContact ? 'donor-consent-error' : undefined}
                    checked={consentToContact}
                    onChange={(e) => setConsentToContact(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>{t.blood.consentLabel}</span>
                </label>
                {errors.consentToContact && (
                  <p id="donor-consent-error" role="alert" className="text-xs text-[#D71920]">
                    {errors.consentToContact}
                  </p>
                )}

                <label htmlFor="donor-consent-medical" className="flex items-start gap-2.5 text-xs text-[#252525] cursor-pointer">
                  <input
                    id="donor-consent-medical"
                    type="checkbox"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(errors.medicalDisclaimerAccepted)}
                    aria-describedby={errors.medicalDisclaimerAccepted ? 'donor-medical-error' : undefined}
                    checked={medicalDisclaimerAccepted}
                    onChange={(e) => setMedicalDisclaimerAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>{t.blood.medicalAckLabel}</span>
                </label>
                {errors.medicalDisclaimerAccepted && (
                  <p id="donor-medical-error" role="alert" className="text-xs text-[#D71920]">
                    {errors.medicalDisclaimerAccepted}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? t.common.loading : t.blood.submitButton}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
