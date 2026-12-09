import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import {
  DEFAULT_COLLABORATORS,
  DEFAULT_CONTACT_INFO,
  DEFAULT_HERO_SLIDES,
  DEFAULT_LEGAL_CONTENT,
  DEFAULT_OBJECTIVES,
  DEFAULT_PROFESSOR_MESSAGES,
  DEFAULT_SETTINGS,
  DEFAULT_STATISTICS,
  getSiteContentDoc,
} from './firebase/services';
import type {
  CollaboratorsDoc,
  HeroSlidesDoc,
  ObjectivesDoc,
  ProfessorMessagesDoc,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
} from './types/nss';
import { MerchandiseProvider } from './context/MerchandiseContext';
import { MyHoursModalProvider } from './context/MyHoursModalContext';
import { CartDrawer } from './components/CartDrawer';
import { MyHoursLookupModal } from './components/MyHoursLookupModal';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { SeoManager } from './components/SeoManager';
import { PageRouteSkeleton } from './components/PageFeedback';
import { HomePage } from './pages/HomePage';

// Route-level code splitting for mobile/low-bandwidth optimization
const AboutHubPage = lazy(() => import('./pages/AboutHubPage').then((m) => ({ default: m.AboutHubPage })));
const AboutNssPage = lazy(() => import('./pages/AboutNssPage').then((m) => ({ default: m.AboutNssPage })));
const AboutUnitPage = lazy(() => import('./pages/AboutUnitPage').then((m) => ({ default: m.AboutUnitPage })));
const TeamPage = lazy(() => import('./pages/TeamPage').then((m) => ({ default: m.TeamPage })));
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage })));
const ActivityDetailPage = lazy(() =>
  import('./pages/ActivityDetailPage').then((m) => ({ default: m.ActivityDetailPage }))
);
const EventsPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })));
const CommunityHubPage = lazy(() =>
  import('./pages/CommunityHubPage').then((m) => ({ default: m.CommunityHubPage }))
);
const ResourcesHubPage = lazy(() =>
  import('./pages/ResourcesHubPage').then((m) => ({ default: m.ResourcesHubPage }))
);
const BlogPage = lazy(() => import('./pages/BlogPage').then((m) => ({ default: m.BlogPage })));
const BlogDetailPage = lazy(() => import('./pages/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })));
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const MerchandisePage = lazy(() =>
  import('./pages/MerchandisePage').then((m) => ({ default: m.MerchandisePage }))
);
const MerchandiseDetailPage = lazy(() =>
  import('./pages/MerchandiseDetailPage').then((m) => ({ default: m.MerchandiseDetailPage }))
);
const CheckoutCartPage = lazy(() =>
  import('./pages/CheckoutCartPage').then((m) => ({ default: m.CheckoutCartPage }))
);
const GalleryPage = lazy(() => import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const AchievementsPage = lazy(() =>
  import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const NoticesPage = lazy(() => import('./pages/NoticesPage').then((m) => ({ default: m.NoticesPage })));
const UpdatesPage = lazy(() => import('./pages/UpdatesPage').then((m) => ({ default: m.UpdatesPage })));
const BloodDonationPage = lazy(() =>
  import('./pages/BloodDonationPage').then((m) => ({ default: m.BloodDonationPage }))
);
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const MyHoursPage = lazy(() =>
  import('./pages/MyHoursPage').then((m) => ({ default: m.MyHoursPage }))
);
const CertificateVerifyPage = lazy(() =>
  import('./pages/CertificateVerifyPage').then((m) => ({ default: m.CertificateVerifyPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const AdminPortalPage = lazy(() =>
  import('./pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage }))
);
const SuperadminPortalPage = lazy(() =>
  import('./pages/SuperadminPortalPage').then((m) => ({ default: m.SuperadminPortalPage }))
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
  const [heroSlidesDoc, setHeroSlidesDoc] = useState<HeroSlidesDoc>(DEFAULT_HERO_SLIDES);
  const [objectivesDoc, setObjectivesDoc] = useState<ObjectivesDoc>(DEFAULT_OBJECTIVES);
  const [collaboratorsDoc, setCollaboratorsDoc] = useState<CollaboratorsDoc>(DEFAULT_COLLABORATORS);
  const [professorMessagesDoc, setProfessorMessagesDoc] = useState<ProfessorMessagesDoc>(
    DEFAULT_PROFESSOR_MESSAGES
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadSiteContent = useCallback(async () => {
    const [
      loadedSettings,
      loadedStats,
      loadedContact,
      loadedLegal,
      loadedHeroSlides,
      loadedObjectives,
      loadedCollaborators,
      loadedProfessorMessages,
    ] = await Promise.all([
      getSiteContentDoc<SiteSettings>('settings', DEFAULT_SETTINGS),
      getSiteContentDoc<SiteStatistics>('statistics', DEFAULT_STATISTICS),
      getSiteContentDoc<SiteContactInfo>('contactInfo', DEFAULT_CONTACT_INFO),
      getSiteContentDoc<SiteLegalContent>('legal', DEFAULT_LEGAL_CONTENT),
      getSiteContentDoc<HeroSlidesDoc>('heroSlides', DEFAULT_HERO_SLIDES),
      getSiteContentDoc<ObjectivesDoc>('objectives', DEFAULT_OBJECTIVES),
      getSiteContentDoc<CollaboratorsDoc>('collaborators', DEFAULT_COLLABORATORS),
      getSiteContentDoc<ProfessorMessagesDoc>('professorMessages', DEFAULT_PROFESSOR_MESSAGES),
    ]);
    setSettings(loadedSettings);
    setStatistics(loadedStats);
    setContactInfo(loadedContact);
    setLegalContent(loadedLegal);
    setHeroSlidesDoc(loadedHeroSlides);
    setObjectivesDoc(loadedObjectives);
    setCollaboratorsDoc(loadedCollaborators);
    setProfessorMessagesDoc(loadedProfessorMessages);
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
    <MotionConfig reducedMotion="user">
      <MerchandiseProvider>
        <MyHoursModalProvider>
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
            <CartDrawer />
            <MyHoursLookupModal />

          <main id="main-content" tabIndex={-1} className="flex-1">
            <Suspense fallback={<PageRouteSkeleton />}>
              <Routes>
                <Route
                  path="/"
                  element={
                    <HomePage
                      heroSlides={heroSlidesDoc.slides}
                      objectives={objectivesDoc.items}
                      collaborators={collaboratorsDoc.items}
                      professorMessages={professorMessagesDoc.items}
                      statistics={statistics}
                    />
                  }
                />
                <Route path="/about" element={<AboutHubPage settings={settings} />} />
                <Route path="/about-nss" element={<AboutNssPage />} />
                <Route path="/about-unit" element={<AboutUnitPage settings={settings} />} />
                <Route path="/team" element={<TeamPage />} />
                <Route path="/activities" element={<ActivitiesPage />} />
                <Route path="/activities/:id" element={<ActivityDetailPage />} />
                <Route path="/events" element={<EventsPage />} />
                <Route path="/community" element={<CommunityHubPage />} />
                <Route path="/resources" element={<ResourcesHubPage />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/:slug" element={<BlogDetailPage />} />
                <Route path="/faqs" element={<FaqPage />} />
                <Route path="/merchandise" element={<MerchandisePage />} />
                <Route path="/merchandise/:id" element={<MerchandiseDetailPage />} />
                <Route path="/cart" element={<CheckoutCartPage mode="cart" />} />
                <Route path="/checkout" element={<CheckoutCartPage mode="checkout" />} />
                <Route path="/orders" element={<CheckoutCartPage mode="orders" />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="/achievements" element={<AchievementsPage />} />
                <Route path="/notices" element={<NoticesPage />} />
                <Route path="/updates" element={<UpdatesPage />} />
                <Route path="/my-hours" element={<MyHoursPage settings={settings} />} />
                <Route path="/certificate-verify" element={<CertificateVerifyPage />} />
                <Route path="/blood-donation" element={<BloodDonationPage />} />
                <Route path="/contact" element={<ContactPage contact={contactInfo} />} />
                <Route path="/privacy" element={<PrivacyPolicyPage legal={legalContent} />} />
                <Route path="/terms" element={<TermsPage legal={legalContent} />} />
                <Route
                  path="/admin"
                  element={
                    <AdminPortalPage
                      settings={settings}
                      statistics={statistics}
                      contactInfo={contactInfo}
                      legalContent={legalContent}
                      heroSlides={heroSlidesDoc.slides}
                      objectives={objectivesDoc.items}
                      collaborators={collaboratorsDoc.items}
                      professorMessages={professorMessagesDoc.items}
                      onRefreshSiteContent={loadSiteContent}
                    />
                  }
                />
                <Route
                  path="/superadmin"
                  element={
                    <SuperadminPortalPage
                      settings={settings}
                      statistics={statistics}
                      contactInfo={contactInfo}
                      legalContent={legalContent}
                      heroSlides={heroSlidesDoc.slides}
                      objectives={objectivesDoc.items}
                      collaborators={collaboratorsDoc.items}
                      professorMessages={professorMessagesDoc.items}
                      onRefreshSiteContent={loadSiteContent}
                    />
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>

          <Footer settings={settings} contact={contactInfo} />
          </div>
        </MyHoursModalProvider>
      </MerchandiseProvider>
    </MotionConfig>
  );
}
