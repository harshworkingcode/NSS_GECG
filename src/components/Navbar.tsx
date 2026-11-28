import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X, Shield, UserCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { NssEmblem } from './NssEmblem';
import type { SiteSettings } from '../types/nss';

interface NavbarProps {
  settings: SiteSettings;
}

export const Navbar: React.FC<NavbarProps> = ({ settings }) => {
  const { lang, setLang, t, pickText } = useI18n();
  const { user, isStaff } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'about' | 'programs' | 'updates' | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setOpenDropdown(null);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const announcement = pickText(settings.announcementText, settings.announcementTextHi);

  return (
    <div ref={navRef} className="sticky top-0 z-40 bg-white border-b border-slate-200">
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

      <header className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Lockup */}
        <Link
          to="/"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] rounded-md"
        >
          <NssEmblem logoUrl={settings.officialLogoUrl} size="sm" />
          <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-[#14213D] whitespace-nowrap">
            {t.brand.shortTitle}
          </span>
        </Link>

        {/* Zone 2: Concise Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#252525]" aria-label="Primary Navigation">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive ? 'border-[#D71920] text-[#14213D] font-semibold' : 'border-transparent hover:text-[#D71920]'
              }`
            }
          >
            {t.nav.home}
          </NavLink>

          {/* About Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'about' ? null : 'about')}
              aria-expanded={openDropdown === 'about'}
              aria-haspopup="true"
              aria-controls="nav-menu-about"
              className="flex items-center gap-1 whitespace-nowrap shrink-0 py-1 hover:text-[#D71920] transition-colors"
            >
              <span>{t.nav.about}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openDropdown === 'about' && (
              <div id="nav-menu-about" className="absolute left-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50">
                <Link to="/about-nss" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.aboutNss}
                </Link>
                <Link to="/about-unit" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.aboutUnit}
                </Link>
                <Link to="/team" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.team}
                </Link>
              </div>
            )}
          </div>

          {/* Initiatives Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'programs' ? null : 'programs')}
              aria-expanded={openDropdown === 'programs'}
              aria-haspopup="true"
              aria-controls="nav-menu-programs"
              className="flex items-center gap-1 whitespace-nowrap shrink-0 py-1 hover:text-[#D71920] transition-colors"
            >
              <span>{t.nav.programs}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openDropdown === 'programs' && (
              <div id="nav-menu-programs" className="absolute left-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50">
                <Link to="/activities" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.activities}
                </Link>
                <Link to="/events" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.events}
                </Link>
                <Link to="/gallery" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.gallery}
                </Link>
                <Link to="/blood-donation" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.bloodDonation}
                </Link>
              </div>
            )}
          </div>

          {/* Updates Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDropdown(openDropdown === 'updates' ? null : 'updates')}
              aria-expanded={openDropdown === 'updates'}
              aria-haspopup="true"
              aria-controls="nav-menu-updates"
              className="flex items-center gap-1 whitespace-nowrap shrink-0 py-1 hover:text-[#D71920] transition-colors"
            >
              <span>{t.nav.resources}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {openDropdown === 'updates' && (
              <div id="nav-menu-updates" className="absolute left-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50">
                <Link to="/notices" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.notices}
                </Link>
                <Link to="/achievements" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.achievements}
                </Link>
                <Link to="/certificate-verify" className="block px-4 py-2 text-sm text-[#252525] hover:bg-[#F3F5F7] hover:text-[#D71920]">
                  {t.nav.verifyCertificate}
                </Link>
              </div>
            )}
          </div>

          <NavLink
            to="/contact"
            className={({ isActive }) =>
              `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive ? 'border-[#D71920] text-[#14213D] font-semibold' : 'border-transparent hover:text-[#D71920]'
              }`
            }
          >
            {t.nav.contact}
          </NavLink>
        </nav>

        {/* Zone 3: Language Switcher + Portal + Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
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

          {isStaff && (
            <Link
              to="/admin/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-200 rounded-md hover:bg-[#F3F5F7] transition-colors whitespace-nowrap shrink-0"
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
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#D71920] rounded-md hover:bg-[#B51218] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.joinNss}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            className="lg:hidden p-2 rounded-md border border-slate-200 text-[#14213D] hover:bg-[#F3F5F7] min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile Navigation"
          className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 max-h-[80vh] overflow-y-auto"
        >
          <div className="grid grid-cols-1 gap-1 text-sm font-medium text-[#252525]">
            <Link to="/" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.home}</Link>
            <Link to="/about-nss" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.aboutNss}</Link>
            <Link to="/about-unit" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.aboutUnit}</Link>
            <Link to="/team" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.team}</Link>
            <Link to="/activities" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.activities}</Link>
            <Link to="/events" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.events}</Link>
            <Link to="/gallery" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.gallery}</Link>
            <Link to="/achievements" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.achievements}</Link>
            <Link to="/notices" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.notices}</Link>
            <Link to="/blood-donation" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.bloodDonation}</Link>
            <Link to="/certificate-verify" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.verifyCertificate}</Link>
            <Link to="/contact" className="px-3 py-2.5 rounded-md hover:bg-[#F3F5F7]">{t.nav.contact}</Link>
            <div className="pt-3 mt-2 border-t border-slate-200 flex flex-col gap-2">
              <Link
                to="/register"
                className="w-full text-center px-4 py-2.5 bg-[#D71920] text-white rounded-md font-semibold"
              >
                {t.nav.joinNss}
              </Link>
              <Link
                to="/volunteer"
                className="w-full text-center px-4 py-2.5 border border-slate-200 text-[#14213D] rounded-md font-semibold"
              >
                {user ? t.nav.volunteerPortal : t.nav.signIn}
              </Link>
              {isStaff && (
                <Link
                  to="/admin/dashboard"
                  className="w-full text-center px-4 py-2.5 bg-[#14213D] text-white rounded-md font-semibold"
                >
                  {t.nav.adminDashboard}
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </div>
  );
};
