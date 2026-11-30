import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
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

export const Footer: React.FC<FooterProps> = ({ settings, contact }) => {
  const { lang, t, pickText } = useI18n();
  const socialEntries = Object.entries(contact.socialLinks || {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0 && isSafeUrl(url)
  );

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

  return (
    <footer className="bg-[#14213D] text-white border-t border-[#1E3158]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Column 1: NSS GEC Godda Identity, Official Campus Location, Contact & Social Links */}
          <div className="lg:col-span-4 min-w-0 space-y-4">
            <InstitutionalBrandLockup
              nssLogoUrl={settings.officialLogoUrl}
              collegeLogoUrl={settings.collegeSealUrl}
              darkSurface
              compact
              variant="footer"
            />

            <div className="pt-1 space-y-2">
              <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#D4A017] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.footer.campusLocation}</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {displayAddress || OFFICIAL_GEC_GODDA_ADDRESS}
              </p>
            </div>

            {(contact.officialEmail || contact.contactPhone || socialEntries.length > 0) && (
              <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs text-slate-300">
                {contact.officialEmail && (
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#D4A017] shrink-0" aria-hidden="true" />
                    <a href={`mailto:${contact.officialEmail}`} className="hover:text-white underline">
                      {contact.officialEmail}
                    </a>
                  </p>
                )}
                {contact.contactPhone && (
                  <p className="flex items-center gap-2 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#D4A017] shrink-0" aria-hidden="true" />
                    <span>{contact.contactPhone}</span>
                  </p>
                )}
                {socialEntries.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-3">
                    {socialEntries.map(([name, url]) => (
                      <a
                        key={name}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-200 hover:text-[#D4A017] capitalize underline"
                      >
                        {name}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Column 2: Essential Links */}
          <div className="lg:col-span-3">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              {t.footer.essentialLinks}
            </h3>
            <ul className="grid grid-cols-2 lg:grid-cols-1 gap-x-6 gap-y-2 text-sm text-slate-200">
              {essentialLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="hover:text-[#D4A017] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Compact Google Maps Preview & Directions for GEC Godda */}
          <div className="lg:col-span-5">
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

        {/* Bottom Hairline Legal & Copyright Bar (No Developer Credits) */}
        <div className="mt-8 pt-5 border-t border-[#1E3158] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-300">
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
