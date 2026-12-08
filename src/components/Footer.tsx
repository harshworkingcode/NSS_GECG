import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { InstitutionalBrandLockup } from './NssEmblem';
import {
  CampusMap,
  OFFICIAL_GEC_GODDA_ADDRESS,
  OFFICIAL_GEC_GODDA_ADDRESS_HI,
  resolveOfficialCampusAddress,
} from './CampusMap';
import type { SiteContactInfo, SiteSettings } from '../types/nss';
import { isSafeUrl } from '../utils/validation';

interface FooterProps {
  settings: SiteSettings;
  contact: SiteContactInfo;
}

const DEFAULT_WHATSAPP_NUMBER = '9472702655';

const LinkedInIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
    <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
  </svg>
);

const GmailIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
    <path d="M20 18H18V9.25L12 13L6 9.25V18H4V6H5.2L12 10.25L18.8 6H20M20 4H4C2.89 4 2 4.89 2 6V18A2 2 0 0 0 4 20H20A2 2 0 0 0 22 18V6C22 4.89 21.1 4 20 4Z" />
  </svg>
);

const InstagramIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
    <path d="M7.8 2H16.2C19.4 2 22 4.6 22 7.8V16.2A5.8 5.8 0 0 1 16.2 22H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2M7.6 4A3.6 3.6 0 0 0 4 7.6V16.4C4 18.39 5.61 20 7.6 20H16.4A3.6 3.6 0 0 0 20 16.4V7.6C20 5.61 18.39 4 16.4 4H7.6M17.25 5.5A1.25 1.25 0 0 1 18.5 6.75A1.25 1.25 0 0 1 17.25 8A1.25 1.25 0 0 1 16 6.75A1.25 1.25 0 0 1 17.25 5.5M12 7A5 5 0 0 1 17 12A5 5 0 0 1 12 17A5 5 0 0 1 7 12A5 5 0 0 1 12 7M12 9A3 3 0 0 0 9 12A3 3 0 0 0 12 15A3 3 0 0 0 15 12A3 3 0 0 0 12 9Z" />
  </svg>
);

const FacebookIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
    <path d="M12 2.04C6.5 2.04 2 6.53 2 12.06C2 17.06 5.66 21.21 10.44 21.96V14.96H7.9V12.06H10.44V9.85C10.44 7.34 11.93 5.96 14.22 5.96C15.31 5.96 16.45 6.15 16.45 6.15V8.62H15.19C13.95 8.62 13.56 9.39 13.56 10.18V12.06H16.34L15.89 14.96H13.56V21.96A10 10 0 0 0 22 12.06C22 6.53 17.5 2.04 12 2.04Z" />
  </svg>
);

const WhatsAppIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8 12.27C8.14 12.44 9.76 14.94 12.25 16C12.84 16.27 13.3 16.42 13.66 16.53C14.25 16.72 14.79 16.69 15.22 16.63C15.7 16.56 16.68 16.03 16.89 15.45C17.1 14.87 17.1 14.38 17.04 14.27C16.97 14.17 16.81 14.11 16.56 14C16.31 13.86 15.09 13.26 14.87 13.18C14.64 13.1 14.5 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.74 14.21 11.94 13.95 11 13.11C10.26 12.45 9.77 11.64 9.62 11.39C9.5 11.15 9.61 11 9.73 10.89C9.84 10.78 10 10.6 10.1 10.45C10.23 10.31 10.27 10.2 10.35 10.04C10.43 9.87 10.39 9.73 10.33 9.61C10.27 9.5 9.77 8.26 9.56 7.77C9.36 7.29 9.16 7.35 9 7.34C8.86 7.34 8.7 7.33 8.53 7.33Z" />
  </svg>
);

export const Footer: React.FC<FooterProps> = ({ settings, contact }) => {
  const { lang, t, pickText } = useI18n();

  // Preserve exact official Chatra, Poreyahat address even if legacy default exists in DB
  const resolvedEnglishAddress = resolveOfficialCampusAddress(contact.address);
  const resolvedHindiAddress =
    contact.addressHi?.trim() && contact.addressHi.trim() !== 'गोड्डा, झारखंड, भारत'
      ? contact.addressHi.trim()
      : OFFICIAL_GEC_GODDA_ADDRESS_HI;

  const displayAddress = lang === 'hi' ? resolvedHindiAddress : resolvedEnglishAddress;
  const institutionTitle =
    pickText(contact.institutionName, contact.institutionNameHi) ||
    'Government Engineering College Godda';

  const essentialLinks = [
    { to: '/', label: t.nav.home },
    { to: '/about', label: t.nav.about },
    { to: '/events', label: t.nav.events },
    { to: '/activities', label: t.nav.activities },
    { to: '/merchandise', label: t.nav.merchandise },
    { to: '/contact', label: t.nav.contact },
  ];

  const resolveSafeExternal = (url?: string) => {
    const trimmed = (url || '').trim();
    return trimmed && isSafeUrl(trimmed) && /^https?:\/\//i.test(trimmed) ? trimmed : null;
  };

  const officialEmail = (contact.officialEmail || '').trim();
  const followUsItems = [
    {
      key: 'linkedin',
      label: 'LinkedIn',
      href: resolveSafeExternal(contact.socialLinks?.linkedin),
      to: '/contact',
      icon: LinkedInIcon,
      hoverClass: 'hover:bg-[#0A66C2] hover:border-[#0A66C2]',
    },
    {
      key: 'gmail',
      label: 'Gmail',
      href: officialEmail ? `mailto:${officialEmail}` : null,
      to: '/contact',
      icon: GmailIcon,
      hoverClass: 'hover:bg-[#D71920] hover:border-[#D71920]',
    },
    {
      key: 'instagram',
      label: 'Instagram',
      href: resolveSafeExternal(contact.socialLinks?.instagram),
      to: '/contact',
      icon: InstagramIcon,
      hoverClass: 'hover:bg-[#E1306C] hover:border-[#E1306C]',
    },
    {
      key: 'facebook',
      label: 'Facebook',
      href: resolveSafeExternal(contact.socialLinks?.facebook),
      to: '/contact',
      icon: FacebookIcon,
      hoverClass: 'hover:bg-[#1877F2] hover:border-[#1877F2]',
    },
  ];

  const whatsappDisplay = (contact.contactPhone || '').trim() || DEFAULT_WHATSAPP_NUMBER;
  const whatsappDigits = whatsappDisplay.replace(/\D/g, '') || DEFAULT_WHATSAPP_NUMBER;
  const whatsappHref =
    whatsappDigits.length === 10
      ? `https://wa.me/91${whatsappDigits}`
      : `https://wa.me/${whatsappDigits}`;

  return (
    <footer className="bg-[#14213D] text-white border-t border-[#1E3158]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Top Section: 1. Logos & Texts -> 2. Essential Links -> 3. Campus Location -> 4. Google Map */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 items-start">
          {/* 1. Institutional Logos & Texts */}
          <div className="lg:col-span-4 min-w-0">
            <InstitutionalBrandLockup
              nssLogoUrl={settings.officialLogoUrl}
              collegeLogoUrl={settings.collegeSealUrl}
              darkSurface
              compact
              variant="footer"
            />
          </div>

          {/* 2. Essential Links */}
          <div className="lg:col-span-2">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {t.footer.essentialLinks}
            </h3>
            <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-1.5 text-sm text-slate-200">
              {essentialLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-block py-0.5 hover:text-[#D4A017] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Campus Location */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#D4A017] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.footer.campusLocation}</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {displayAddress || OFFICIAL_GEC_GODDA_ADDRESS}
            </p>
          </div>

          {/* 4. Actual Google Map Location of Government Engineering College Godda */}
          <div className="lg:col-span-4">
            <CampusMap
              lat={contact.latitude}
              lng={contact.longitude}
              institutionName={institutionTitle}
              address={resolvedEnglishAddress}
              openInMapsLabel={t.footer.openInMaps}
              getDirectionsLabel={t.footer.getDirections}
              compact
              darkSurface
            />
          </div>
        </div>

        {/* Second Strip: Left = Follow Us (LinkedIn, Gmail, Instagram, Facebook), Right = Contact Info (WhatsApp Only) */}
        <div className="mt-8 pt-6 border-t border-[#1E3158] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {t.footer.followUs}
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              {followUsItems.map((item) => {
                const Icon = item.icon;
                const sharedClass = `inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 border border-white/15 text-white ${item.hoverClass} hover:-translate-y-0.5 transition-all duration-200`;

                if (item.href) {
                  const isExternalHttp = item.href.startsWith('http');
                  return (
                    <a
                      key={item.key}
                      href={item.href}
                      target={isExternalHttp ? '_blank' : undefined}
                      rel={isExternalHttp ? 'noopener noreferrer' : undefined}
                      aria-label={item.label}
                      title={item.label}
                      className={sharedClass}
                    >
                      <Icon />
                    </a>
                  );
                }

                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    aria-label={item.label}
                    title={item.label}
                    className={sharedClass}
                  >
                    <Icon />
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="sm:text-right">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              {t.footer.contactInfo}
            </h3>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-white/10 border border-white/15 hover:bg-emerald-600/25 hover:border-emerald-400/50 transition-all duration-200"
            >
              <span className="text-emerald-400 shrink-0">
                <WhatsAppIcon />
              </span>
              <span className="font-semibold text-sm text-white tabular-nums">
                {whatsappDisplay}
              </span>
              <span className="text-xs font-medium text-emerald-300">
                ({t.footer.whatsappOnly})
              </span>
            </a>
          </div>
        </div>

        {/* Bottom Hairline Legal & Copyright Bar */}
        <div className="mt-6 pt-5 border-t border-[#1E3158] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300">
          <p>{t.footer.copyright}</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/privacy" className="hover:text-white transition-colors">
              {t.footer.privacyPolicy}
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              {t.footer.termsConditions}
            </Link>
            <a href="/sitemap.xml" className="hover:text-white transition-colors">
              Sitemap
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
