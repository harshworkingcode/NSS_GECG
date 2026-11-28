import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { NssEmblem } from './NssEmblem';
import type { SiteContactInfo, SiteSettings } from '../types/nss';
import { isSafeUrl } from '../utils/validation';

interface FooterProps {
  settings: SiteSettings;
  contact: SiteContactInfo;
}

export const Footer: React.FC<FooterProps> = ({ settings, contact }) => {
  const { t, pickText } = useI18n();
  const socialEntries = Object.entries(contact.socialLinks || {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0 && isSafeUrl(url)
  );

  return (
    <footer className="bg-[#14213D] text-white border-t border-[#1E3158]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Summary */}
          <div>
            <div className="flex items-center gap-3">
              <NssEmblem logoUrl={settings.officialLogoUrl} size="md" />
              <div>
                <p className="font-heading text-lg font-bold text-white leading-tight">
                  {t.brand.shortTitle}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">{t.brand.motto}</p>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              {pickText(contact.institutionName, contact.institutionNameHi)}
            </p>
            <p className="mt-3 text-xs text-[#D4A017] font-medium">
              {t.brand.footerStatement}
            </p>
            {!settings.officialLogoUrl && (
              <p className="mt-3 text-[11px] text-slate-300">
                {t.brand.logoPlaceholderNote}
              </p>
            )}
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-heading text-sm font-semibold text-white mb-4">
              {t.footer.quickLinks}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/about-nss" className="hover:text-white transition-colors">{t.nav.aboutNss}</Link></li>
              <li><Link to="/about-unit" className="hover:text-white transition-colors">{t.nav.aboutUnit}</Link></li>
              <li><Link to="/activities" className="hover:text-white transition-colors">{t.nav.activities}</Link></li>
              <li><Link to="/events" className="hover:text-white transition-colors">{t.nav.events}</Link></li>
              <li><Link to="/team" className="hover:text-white transition-colors">{t.nav.team}</Link></li>
              <li><Link to="/notices" className="hover:text-white transition-colors">{t.nav.notices}</Link></li>
            </ul>
          </div>

          {/* Portals & Services */}
          <div>
            <h3 className="font-heading text-sm font-semibold text-white mb-4">
              {t.footer.portalLinks}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/register" className="hover:text-white transition-colors">{t.nav.joinNss}</Link></li>
              <li><Link to="/volunteer" className="hover:text-white transition-colors">{t.nav.volunteerPortal}</Link></li>
              <li><Link to="/certificate-verify" className="hover:text-white transition-colors">{t.nav.verifyCertificate}</Link></li>
              <li><Link to="/blood-donation" className="hover:text-white transition-colors">{t.nav.bloodDonation}</Link></li>
              <li><Link to="/gallery" className="hover:text-white transition-colors">{t.nav.gallery}</Link></li>
              <li><Link to="/achievements" className="hover:text-white transition-colors">{t.nav.achievements}</Link></li>
            </ul>
          </div>

          {/* Institutional Contact */}
          <div>
            <h3 className="font-heading text-sm font-semibold text-white mb-4">
              {t.footer.contactInfo}
            </h3>
            <div className="space-y-2.5 text-sm text-slate-300">
              <p>{pickText(contact.address, contact.addressHi)}</p>
              {contact.officialEmail ? (
                <p>
                  <a href={`mailto:${contact.officialEmail}`} className="hover:text-white underline">
                    {contact.officialEmail}
                  </a>
                </p>
              ) : (
                <p className="text-xs text-slate-300">{t.contact.emailLabel}: {t.contact.toBeConfirmed}</p>
              )}
              {contact.contactPhone && <p className="tabular-nums">{contact.contactPhone}</p>}
              {socialEntries.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-3 text-xs">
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
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1E3158] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-300">
          <p>{t.footer.copyright}</p>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link to="/privacy" className="hover:text-white transition-colors">
              {t.footer.privacyPolicy}
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              {t.footer.termsConditions}
            </Link>
            <Link to="/contact" className="hover:text-white transition-colors">
              {t.nav.contact}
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
