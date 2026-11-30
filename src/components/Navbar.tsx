import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Shield, ShoppingBag, UserCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { useMerchandiseCart } from '../context/MerchandiseContext';
import { InstitutionalBrandLockup } from './NssEmblem';
import type { SiteSettings } from '../types/nss';

interface NavbarProps {
  settings: SiteSettings;
}

export const Navbar: React.FC<NavbarProps> = ({ settings }) => {
  const { lang, setLang, t, pickText } = useI18n();
  const { user, isStaff } = useAuth();
  const { itemCount, setDrawerOpen } = useMerchandiseCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const announcement = pickText(settings.announcementText, settings.announcementTextHi);

  const navItems: { to: string; label: string }[] = [
    { to: '/', label: t.nav.home },
    { to: '/about', label: t.nav.about },
    { to: '/activities', label: t.nav.activities },
    { to: '/events', label: t.nav.events },
    { to: '/community', label: t.nav.community },
    { to: '/resources', label: t.nav.resources },
    { to: '/merchandise', label: t.nav.merchandise },
    { to: '/contact', label: t.nav.contact },
  ];

  return (
    <div ref={navRef} className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      {settings.announcementActive && announcement && (
        <div className="bg-[#14213D] text-white text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-3 text-center truncate">
            <span className="font-medium truncate">{announcement}</span>
            {settings.announcementLink && (
              <Link
                to={settings.announcementLink}
                className="underline text-[#D4A017] hover:text-white whitespace-nowrap shrink-0 font-medium"
              >
                {t.common.readMore}
              </Link>
            )}
          </div>
        </div>
      )}

      <header className="max-w-[1400px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Institutional Dual Logo Lockup: NSS Logo | Divider | GEC Godda Logo */}
        <Link
          to="/"
          className="flex-1 xl:flex-none min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] rounded-md"
          aria-label="Government Engineering College Godda — National Service Scheme (NSS) Home"
        >
          <InstitutionalBrandLockup
            nssLogoUrl={settings.officialLogoUrl}
            collegeLogoUrl={settings.collegeSealUrl}
          />
        </Link>

        {/* Consolidated Single-Line Primary Navigation */}
        <nav
          className="hidden xl:flex items-center gap-4 2xl:gap-5 text-[13px] font-medium text-[#252525]"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#D71920] text-[#14213D] font-semibold'
                    : 'border-transparent hover:text-[#D71920]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Actions: Language Switcher, Store Bag, Portal, Join CTA, Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="inline-flex items-center border border-slate-200 rounded-md p-0.5 bg-[#F3F5F7]"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              aria-label="Switch language to English"
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              aria-pressed={lang === 'hi'}
              aria-label="Switch language to Hindi"
              className={`px-2 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                lang === 'hi' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              HI
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`${t.store.cartTitle}${itemCount > 0 ? ` (${itemCount})` : ''}`}
            className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-200 rounded-md hover:bg-[#F3F5F7] transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.nav.cart}</span>
            {itemCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[11px] font-bold bg-[#D71920] text-white rounded-full tabular-nums">
                {itemCount}
              </span>
            )}
          </button>

          {isStaff && (
            <Link
              to="/admin/dashboard"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-200 rounded-md hover:bg-[#F3F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
              <span>{t.nav.adminDashboard}</span>
            </Link>
          )}

          <Link
            to="/volunteer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-200 rounded-md hover:bg-[#F3F5F7] transition-colors whitespace-nowrap shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{user ? t.nav.volunteerPortal : t.nav.signIn}</span>
          </Link>

          <Link
            to="/register"
            className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-semibold text-white bg-[#D71920] rounded-md hover:bg-[#B51218] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.joinNss}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            className="xl:hidden p-2 rounded-md border border-slate-200 text-[#14213D] hover:bg-[#F3F5F7] min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Responsive Tablet & Mobile Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile Navigation"
          className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 max-h-[82vh] overflow-y-auto"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-sm font-medium text-[#252525]">
            <Link to="/" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.home}</Link>
            <Link to="/about" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.about}</Link>
            <Link to="/activities" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.activities}</Link>
            <Link to="/events" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.events}</Link>
            <Link to="/community" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.community}</Link>
            <Link to="/resources" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.resources}</Link>
            <Link to="/merchandise" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.merchandise}</Link>
            <Link to="/orders" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.orders}</Link>
            <Link to="/blog" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.blog}</Link>
            <Link to="/faqs" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.faqs}</Link>
            <Link to="/certificate-verify" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.verifyCertificate}</Link>
            <Link to="/contact" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.contact}</Link>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
            <Link
              to="/register"
              className="flex-1 text-center px-4 py-2.5 bg-[#D71920] text-white rounded-md font-semibold text-sm"
            >
              {t.nav.joinNss}
            </Link>
            <Link
              to="/volunteer"
              className="flex-1 text-center px-4 py-2.5 border border-slate-200 text-[#14213D] rounded-md font-semibold text-sm"
            >
              {user ? t.nav.volunteerPortal : t.nav.signIn}
            </Link>
            {isStaff && (
              <Link
                to="/admin/dashboard"
                className="flex-1 text-center px-4 py-2.5 bg-[#14213D] text-white rounded-md font-semibold text-sm"
              >
                {t.nav.adminDashboard}
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
};
