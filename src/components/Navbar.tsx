import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  Clock,
  FileCheck2,
  HeartHandshake,
  HelpCircle,
  Home,
  Image,
  Info,
  Mail,
  Menu,
  Shield,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { useMyHoursModal } from '../context/MyHoursModalContext';
import { InstitutionalBrandLockup } from './NssEmblem';
import type { SiteSettings } from '../types/nss';

interface NavbarProps {
  settings: SiteSettings;
}

export const Navbar: React.FC<NavbarProps> = ({ settings }) => {
  const { lang, setLang, t, pickText } = useI18n();
  const { isStaff } = useAuth();
  const { isOpen: myHoursOpen, openModal: openMyHoursModal } = useMyHoursModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const menuOpenSourceRef = useRef<'hover' | 'click' | null>(null);
  const location = useLocation();

  useEffect(() => {
    menuOpenSourceRef.current = null;
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        menuOpenSourceRef.current = null;
        setMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        menuOpenSourceRef.current = null;
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  const clearHoverTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const handleMenuMouseEnter = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      clearHoverTimer();
      setMenuOpen((prev) => {
        if (!prev) {
          menuOpenSourceRef.current = 'hover';
        }
        return true;
      });
    }
  };

  const handleMenuMouseLeave = () => {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      clearHoverTimer();
      if (menuOpenSourceRef.current === 'hover') {
        hoverCloseTimerRef.current = window.setTimeout(() => {
          menuOpenSourceRef.current = null;
          setMenuOpen(false);
        }, 180);
      }
    }
  };

  const handleMenuButtonClick = () => {
    clearHoverTimer();
    setMenuOpen((prev) => {
      if (!prev) {
        menuOpenSourceRef.current = 'click';
        return true;
      }
      if (menuOpenSourceRef.current === 'hover') {
        menuOpenSourceRef.current = 'click';
        return true;
      }
      menuOpenSourceRef.current = null;
      return false;
    });
  };

  const announcement = pickText(settings.announcementText, settings.announcementTextHi);

  const menuGroups = [
    {
      title: t.nav.menuAboutGroup,
      links: [
        { to: '/about-nss', label: t.nav.aboutNss, icon: Info },
        { to: '/about-unit', label: t.nav.aboutUnit, icon: Users },
        { to: '/team', label: t.nav.team, icon: Users },
      ],
    },
    {
      title: t.nav.menuProgramsGroup,
      links: [
        { to: '/activities', label: t.nav.activities, icon: BookOpen },
        { to: '/events', label: t.nav.events, icon: Calendar },
        { to: '/achievements', label: t.nav.achievements, icon: Award },
        { to: '/gallery', label: t.nav.gallery, icon: Image },
      ],
    },
    {
      title: t.nav.menuResourcesGroup,
      links: [
        { to: '/blog', label: t.nav.blog, icon: BookOpen },
        { to: '/faqs', label: t.nav.faqs, icon: HelpCircle },
        { to: '/updates', label: t.nav.latestUpdates, icon: Bell },
        { to: '/notices', label: t.nav.notices, icon: Bell },
        { to: '/resources', label: t.nav.usefulResources, icon: FileCheck2 },
        { to: '/certificate-verify', label: t.nav.verifyCertificate, icon: FileCheck2 },
        { to: '/blood-donation', label: t.nav.bloodDonation, icon: HeartHandshake },
        { to: '/contact', label: t.nav.contact, icon: Mail },
      ],
    },
  ];

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      {settings.announcementActive && announcement && (
        <div className="bg-[#14213D] text-white text-xs py-1.5 px-3 sm:px-4">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 sm:gap-3 text-center min-w-0">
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

      <header className="relative max-w-[1400px] mx-auto px-3 sm:px-4 md:px-4 lg:px-6 py-2 md:py-0 md:h-[72px] lg:h-[76px] flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 md:gap-2.5 lg:gap-6">
        {/* Left: [ NSS LOGO ] [ COLLEGE LOGO ] | National Service Scheme / Government Engineering College Godda */}
        <Link
          to="/"
          className="group min-w-0 md:shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D] rounded-md py-0.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.01]"
          aria-label="National Service Scheme — Government Engineering College Godda Home"
        >
          <InstitutionalBrandLockup
            nssLogoUrl={settings.officialLogoUrl}
            collegeLogoUrl={settings.collegeSealUrl}
            variant="header"
          />
        </Link>

        {/* Right Controls: Home + EN/HI Switcher + Merchandise + My Hours + Three-Line Menu */}
        <div className="flex items-center justify-between md:justify-end gap-1 sm:gap-1.5 lg:gap-2.5 pt-1.5 border-t border-slate-100 md:pt-0 md:border-t-0 shrink-0 min-w-0">
          {/* Home directly beside Language Switcher (EN / HI) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <NavLink
              to="/"
              end
              aria-label={t.nav.home}
              title={t.nav.home}
              className={({ isActive }) =>
                `group relative inline-flex items-center gap-1.5 px-2 lg:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-md transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 min-h-[38px] hover:-translate-y-0.5 active:translate-y-0 after:content-[''] after:absolute after:bottom-1 after:left-2 after:right-2 after:h-[2px] after:rounded-full after:bg-[#D71920] after:transition-transform after:duration-200 after:origin-center ${
                  isActive
                    ? 'text-[#D71920] bg-red-50/80 shadow-xs after:scale-x-100'
                    : 'text-[#14213D] hover:text-[#D71920] hover:bg-red-50/70 hover:shadow-xs after:scale-x-0 hover:after:scale-x-100'
                }`
              }
            >
              <Home
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                aria-hidden="true"
              />
              <span>{t.nav.home}</span>
            </NavLink>

            <div
              className="inline-flex items-center border border-slate-200 hover:border-[#14213D]/30 rounded-md p-0.5 bg-[#F3F5F7] shrink-0 transition-colors duration-200 min-h-[38px]"
              role="group"
              aria-label="Language selection"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                aria-label="Switch language to English"
                className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap cursor-pointer active:scale-95 min-h-[30px] flex items-center justify-center ${
                  lang === 'en'
                    ? 'bg-[#14213D] text-white shadow-xs'
                    : 'text-[#4B5563] hover:bg-white hover:text-[#D71920] hover:shadow-xs'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                aria-pressed={lang === 'hi'}
                aria-label="Switch language to Hindi"
                className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap cursor-pointer active:scale-95 min-h-[30px] flex items-center justify-center ${
                  lang === 'hi'
                    ? 'bg-[#14213D] text-white shadow-xs'
                    : 'text-[#4B5563] hover:bg-white hover:text-[#D71920] hover:shadow-xs'
                }`}
              >
                HI
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            {/* Merchandise Navigation Action */}
            <NavLink
              to="/merchandise"
              className={({ isActive }) =>
                `group inline-flex items-center gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-md transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 min-h-[38px] border hover:-translate-y-0.5 active:translate-y-0 ${
                  isActive
                    ? 'bg-[#D71920] text-white border-[#D71920] shadow-sm shadow-[#D71920]/20'
                    : 'bg-[#14213D] text-white border-[#14213D] hover:bg-[#D71920] hover:border-[#D71920] hover:shadow-md hover:shadow-[#D71920]/20'
                }`
              }
            >
              <ShoppingBag
                className="w-3.5 h-3.5 shrink-0 hidden lg:inline transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-hover:-rotate-6"
                aria-hidden="true"
              />
              <span>{t.nav.merchandise}</span>
            </NavLink>

            {/* My Hours Individual Lookup Popup Trigger */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openMyHoursModal();
              }}
              aria-haspopup="dialog"
              aria-expanded={myHoursOpen}
              className={`group inline-flex items-center gap-1.5 px-2 sm:px-2.5 lg:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-md border transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer hover:-translate-y-0.5 active:translate-y-0 ${
                location.pathname === '/my-hours' || myHoursOpen
                  ? 'border-[#D71920] text-[#D71920] bg-red-50/70 shadow-xs'
                  : 'border-slate-300 text-[#14213D] bg-white hover:bg-[#14213D] hover:text-white hover:border-[#14213D] hover:shadow-md hover:shadow-[#14213D]/15'
              }`}
            >
              <Clock
                className="w-3.5 h-3.5 shrink-0 hidden lg:inline transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                aria-hidden="true"
              />
              <span>{t.nav.myHours}</span>
            </button>

            {isStaff && (
              <Link
                to="/admin/dashboard"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-300 rounded-md hover:bg-[#14213D] hover:text-white hover:border-[#14213D] hover:-translate-y-0.5 active:translate-y-0 hover:shadow-md hover:shadow-[#14213D]/15 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <Shield className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                <span>{t.nav.adminDashboard}</span>
              </Link>
            )}

            {/* Three-Line Menu Button + Hover / Tap Dropdown */}
            <div
              ref={menuContainerRef}
              className="sm:relative shrink-0"
              onMouseEnter={handleMenuMouseEnter}
              onMouseLeave={handleMenuMouseLeave}
            >
              <button
                type="button"
                onClick={handleMenuButtonClick}
                aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
                aria-expanded={menuOpen}
                aria-haspopup="true"
                aria-controls="site-three-line-menu"
                className={`inline-flex items-center justify-center p-1.5 sm:p-2 rounded-md border transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] min-w-[38px] min-h-[38px] cursor-pointer hover:-translate-y-0.5 active:translate-y-0 ${
                  menuOpen
                    ? 'bg-[#14213D] text-white border-[#14213D] shadow-md shadow-[#14213D]/15'
                    : 'bg-white border-slate-300 text-[#14213D] hover:bg-[#14213D] hover:text-white hover:border-[#14213D] hover:shadow-md hover:shadow-[#14213D]/15'
                }`}
              >
                {menuOpen ? (
                  <X className="w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200" aria-hidden="true" />
                ) : (
                  <Menu className="w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200" aria-hidden="true" />
                )}
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.nav
                    id="site-three-line-menu"
                    aria-label="Site Directory Menu"
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="absolute left-3 right-3 sm:left-auto sm:right-0 top-[calc(100%+6px)] sm:top-[calc(100%+8px)] sm:w-[540px] max-h-[75vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-4 sm:p-5 z-50"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      {menuGroups.map((group) => (
                        <div key={group.title}>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#D71920] pb-2 mb-2 border-b border-slate-100">
                            {group.title}
                          </p>
                          <ul className="space-y-1">
                            {group.links.map((item) => {
                              const Icon = item.icon;
                              return (
                                <li key={item.to}>
                                  <Link
                                    to={item.to}
                                    onClick={() => setMenuOpen(false)}
                                    className="group flex items-center gap-2 px-2 py-2 rounded-md text-xs sm:text-[13px] font-medium text-[#252525] hover:bg-red-50/70 hover:text-[#D71920] hover:translate-x-0.5 transition-all duration-150"
                                  >
                                    <Icon className="w-3.5 h-3.5 text-[#6B7280] group-hover:text-[#D71920] group-hover:scale-110 transition-all duration-150 shrink-0" aria-hidden="true" />
                                    <span>{item.label}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {isStaff && (
                      <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                        <Link
                          to="/admin/dashboard"
                          onClick={() => setMenuOpen(false)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#D71920] transition-colors duration-200"
                        >
                          <Shield className="w-4 h-4 text-[#D4A017]" aria-hidden="true" />
                          <span>{t.nav.adminDashboard}</span>
                        </Link>
                      </div>
                    )}
                  </motion.nav>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
};
