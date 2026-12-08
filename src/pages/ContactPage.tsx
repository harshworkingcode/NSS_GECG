import React, { useRef, useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { submitContactMessage } from '../firebase/services';
import type { SiteContactInfo } from '../types/nss';
import { isSafeUrl, validateContactForm } from '../utils/validation';
import {
  CampusMap,
  OFFICIAL_GEC_GODDA_ADDRESS_HI,
  resolveOfficialCampusAddress,
} from '../components/CampusMap';

interface ContactPageProps {
  contact: SiteContactInfo;
}

export const ContactPage: React.FC<ContactPageProps> = ({ contact }) => {
  const { lang, t, pickText } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const formLoadedAtRef = useRef<number>(Date.now());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    const valErrors = validateContactForm({ name, email, subject, message });
    setErrors(valErrors);
    if (Object.keys(valErrors).length > 0) return;

    setSubmitting(true);
    try {
      await submitContactMessage(
        { name, email, subject, message },
        { honeypot, formLoadedAt: formLoadedAtRef.current }
      );
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setHoneypot('');
      formLoadedAtRef.current = Date.now();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  const socialEntries = Object.entries(contact.socialLinks || {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0 && isSafeUrl(url)
  );
  const resolvedEnglishAddress = resolveOfficialCampusAddress(contact.address);
  const resolvedHindiAddress =
    contact.addressHi?.trim() && contact.addressHi.trim() !== 'गोड्डा, झारखंड, भारत'
      ? contact.addressHi.trim()
      : OFFICIAL_GEC_GODDA_ADDRESS_HI;
  const displayAddress = lang === 'hi' ? resolvedHindiAddress : resolvedEnglishAddress;

  return (
    <div className="bg-white">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.contact.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.contact.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Institutional Details + Google Maps */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.contact.institutionCardTitle}
            </h2>

            <div className="flex items-start gap-3 text-sm">
              <MapPin className="w-4 h-4 text-[#D71920] shrink-0 mt-1" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#14213D]">
                  {pickText(contact.institutionName, contact.institutionNameHi)}
                </p>
                <p className="text-[#6B7280]">{displayAddress}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Mail className="w-4 h-4 text-[#D71920] shrink-0 mt-1" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#14213D]">{t.contact.emailLabel}</p>
                <p className="text-[#6B7280]">
                  {contact.officialEmail || t.contact.toBeConfirmed}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Phone className="w-4 h-4 text-[#D71920] shrink-0 mt-1" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#14213D]">{t.contact.phoneLabel}</p>
                <p className="text-[#6B7280] tabular-nums">
                  {contact.contactPhone || t.contact.toBeConfirmed}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm">
              <Clock className="w-4 h-4 text-[#D71920] shrink-0 mt-1" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#14213D]">{t.contact.hoursLabel}</p>
                <p className="text-[#6B7280]">
                  {pickText(contact.officeHours, contact.officeHoursHi) || t.contact.toBeConfirmed}
                </p>
              </div>
            </div>

            {socialEntries.length > 0 && (
              <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-4 text-xs">
                {socialEntries.map(([platform, url]) => (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#14213D] hover:text-[#D71920] capitalize underline"
                  >
                    {platform}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D] mb-3">
              {t.contact.mapTitle}
            </h2>
            <CampusMap
              lat={contact.latitude}
              lng={contact.longitude}
              institutionName={pickText(contact.institutionName, contact.institutionNameHi)}
              address={resolvedEnglishAddress}
              openInMapsLabel={t.contact.openInMaps}
              getDirectionsLabel={t.footer.getDirections}
            />
          </div>
        </div>

        {/* Right: Contact Form */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="font-heading text-xl font-bold text-[#14213D]">
              {t.contact.formTitle}
            </h2>

            {sent && (
              <div role="status" className="mt-5 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-2.5 text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.contact.sentSuccess}</span>
              </div>
            )}

            {sendError && (
              <div role="alert" className="mt-5 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900">
                {sendError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="contact-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.contact.name} *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.name && (
                  <p id="contact-name-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.contact.email} *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.email && (
                  <p id="contact-email-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.contact.subject} *
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.subject && (
                  <p id="contact-subject-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.subject}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#14213D] mb-1">
                  {t.contact.message} *
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D] transition-colors"
                />
                {errors.message && (
                  <p id="contact-message-error" role="alert" className="mt-1 text-xs text-[#D71920]">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? t.common.loading : t.contact.sendButton}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
