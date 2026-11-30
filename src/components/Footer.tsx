import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { InstitutionalBrandLockup } from './NssEmblem';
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Institutional Identity */}
          <div className="min-w-0">
            <InstitutionalBrandLockup
              nssLogoUrl={settings.officialLogoUrl}
              collegeLogoUrl={settings.collegeSealUrl}
              darkSurface
              compact
            />
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              {pickText(contact.institutionName, contact.institutionNameHi)}
            </p>
            <p className="mt-2.5 text-xs text-[#D4A017] font-semibold tracking-wide">
              {t.brand.motto} · {t.brand.footerStatement}
            </p>
          </div>

          {/* Quick Navigation */}
          <div>
            <h3 className="font-heading text-sm font-semibold text-white mb-4">
              {t.footer.quickLinks}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/about" className="hover:text-white transition-colors">{t.nav.about}</Link></li>
              <li><Link to="/activities" className="hover:text-white transition-colors">{t.nav.activities}</Link></li>
              <li><Link to="/events" className="hover:text-white transition-colors">{t.nav.events}</Link></li>
              <li><Link to="/blog" className="hover:text-white transition-colors">{t.nav.blog}</Link></li>
              <li><Link to="/faqs" className="hover:text-white transition-colors">{t.nav.faqs}</Link></li>
              <li><Link to="/merchandise" className="hover:text-white transition-colors">{t.nav.merchandise}</Link></li>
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
              <li><Link to="/notices" className="hover:text-white transition-colors">{t.nav.notices}</Link></li>
              <li><Link to="/orders" className="hover:text-white transition-colors">{t.nav.orders}</Link></li>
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
