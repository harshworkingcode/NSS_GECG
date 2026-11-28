import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  DEFAULT_CONTACT_INFO,
  DEFAULT_LEGAL_CONTENT,
  DEFAULT_SETTINGS,
  DEFAULT_STATISTICS,
  getSiteContentDoc,
} from './firebase/services';
import type { SiteContactInfo, SiteLegalContent, SiteSettings, SiteStatistics } from './types/nss';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SeoManager } from './components/SeoManager';
import { PageRouteSkeleton } from './components/PageFeedback';
import { HomePage } from './pages/HomePage';

// Route-level code splitting for mobile/low-bandwidth optimization
const AboutNssPage = lazy(() => import('./pages/AboutNssPage').then((m) => ({ default: m.AboutNssPage })));
const AboutUnitPage = lazy(() => import('./pages/AboutUnitPage').then((m) => ({ default: m.AboutUnitPage })));
const TeamPage = lazy(() => import('./pages/TeamPage').then((m) => ({ default: m.TeamPage })));
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage })));
const ActivityDetailPage = lazy(() =>
  import('./pages/ActivityDetailPage').then((m) => ({ default: m.ActivityDetailPage }))
);
const EventsPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })));
const GalleryPage = lazy(() => import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const AchievementsPage = lazy(() =>
  import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const NoticesPage = lazy(() => import('./pages/NoticesPage').then((m) => ({ default: m.NoticesPage })));
const BloodDonationPage = lazy(() =>
  import('./pages/BloodDonationPage').then((m) => ({ default: m.BloodDonationPage }))
);
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const VolunteerRegistrationPage = lazy(() =>
  import('./pages/VolunteerRegistrationPage').then((m) => ({ default: m.VolunteerRegistrationPage }))
);
const VolunteerPortalPage = lazy(() =>
  import('./pages/VolunteerPortalPage').then((m) => ({ default: m.VolunteerPortalPage }))
);
const CertificateVerifyPage = lazy(() =>
  import('./pages/CertificateVerifyPage').then((m) => ({ default: m.CertificateVerifyPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminForgotPasswordPage = lazy(() =>
  import('./pages/AdminForgotPasswordPage').then((m) => ({ default: m.AdminForgotPasswordPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [statistics, setStatistics] = useState<SiteStatistics>(DEFAULT_STATISTICS);
  const [contactInfo, setContactInfo] = useState<SiteContactInfo>(DEFAULT_CONTACT_INFO);
  const [legalContent, setLegalContent] = useState<SiteLegalContent>(DEFAULT_LEGAL_CONTENT);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadSiteContent = useCallback(async () => {
    const [loadedSettings, loadedStats, loadedContact, loadedLegal] = await Promise.all([
      getSiteContentDoc<SiteSettings>('settings', DEFAULT_SETTINGS),
      getSiteContentDoc<SiteStatistics>('statistics', DEFAULT_STATISTICS),
      getSiteContentDoc<SiteContactInfo>('contactInfo', DEFAULT_CONTACT_INFO),
      getSiteContentDoc<SiteLegalContent>('legal', DEFAULT_LEGAL_CONTENT),
    ]);
    setSettings(loadedSettings);
    setStatistics(loadedStats);
    setContactInfo(loadedContact);
    setLegalContent(loadedLegal);
  }, []);

  useEffect(() => {
    void loadSiteContent();
  }, [loadSiteContent]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#252525]">
      <SeoManager contact={contactInfo} settings={settings} />
      <ScrollToTop />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#14213D] focus:text-white focus:text-xs focus:font-semibold focus:rounded-md focus:shadow-lg"
      >
        Skip to main content
      </a>

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar settings={settings} />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <Suspense fallback={<PageRouteSkeleton />}>
          <Routes>
            <Route path="/" element={<HomePage settings={settings} statistics={statistics} />} />
            <Route path="/about-nss" element={<AboutNssPage />} />
            <Route path="/about-unit" element={<AboutUnitPage settings={settings} />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/activities/:id" element={<ActivityDetailPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/notices" element={<NoticesPage />} />
            <Route path="/register" element={<VolunteerRegistrationPage />} />
            <Route path="/volunteer" element={<VolunteerPortalPage />} />
            <Route path="/certificate-verify" element={<CertificateVerifyPage />} />
            <Route path="/blood-donation" element={<BloodDonationPage />} />
            <Route path="/contact" element={<ContactPage contact={contactInfo} />} />
            <Route path="/privacy" element={<PrivacyPolicyPage legal={legalContent} />} />
            <Route path="/terms" element={<TermsPage legal={legalContent} />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
            <Route
              path="/admin/dashboard"
              element={
                <AdminDashboardPage
                  settings={settings}
                  statistics={statistics}
                  contactInfo={contactInfo}
                  legalContent={legalContent}
                  onRefreshSiteContent={loadSiteContent}
                />
              }
            />
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      <Footer settings={settings} contact={contactInfo} />
    </div>
  );
}
