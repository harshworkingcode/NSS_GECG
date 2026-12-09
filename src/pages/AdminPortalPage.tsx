import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  Image,
  LogOut,
  RefreshCw,
  Shield,
  X,
} from 'lucide-react';
import {
  fetchPublishedActivities,
  fetchPublishedEvents,
  fetchPublishedAlbums,
  fetchPublishedGalleryItems,
} from '../firebase/services';
import type {
  CollaboratorItem,
  GalleryAlbum,
  GalleryItem,
  HeroSlideItem,
  NssActivity,
  NssEvent,
  NssObjectiveItem,
  ProfessorMessageItem,
  SiteStatistics,
} from '../types/nss';
import {
  getInMemoryPortalToken,
  portalFetch,
  setInMemoryPortalRole,
  setInMemoryPortalToken,
} from '../utils/portalApi';
import { HomePage } from './HomePage';
import { PortalLoginModal, type PortalSessionInfo } from '../components/PortalLoginModal';
import { CoordinatorHoursManager } from '../components/admin/CoordinatorHoursManager';
import { AdminGalleryPanel } from '../components/admin/AdminCmsCommsPanels';
import {
  AdminActivitiesPanel,
  AdminEventsPanel,
} from '../components/admin/AdminProgramsPanels';

export interface AdminPortalPageProps {
  heroSlides: HeroSlideItem[];
  objectives: NssObjectiveItem[];
  collaborators: CollaboratorItem[];
  professorMessages: ProfessorMessageItem[];
  statistics: SiteStatistics;
  onRefreshSiteContent: () => Promise<void>;
}

type AdminSectionTab = 'hours' | 'gallery' | 'activities';

function mergeById<T extends { id: string }>(
  serverItems: T[],
  publicItems: T[],
  deletedIds: string[]
): T[] {
  const deletedSet = new Set(deletedIds || []);
  const serverIds = new Set(serverItems.map((item) => item.id));
  return [
    ...serverItems,
    ...publicItems.filter((item) => !deletedSet.has(item.id) && !serverIds.has(item.id)),
  ];
}

export const AdminPortalPage: React.FC<AdminPortalPageProps> = ({
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
  statistics,
  onRefreshSiteContent,
}) => {
  const navigate = useNavigate();

  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<PortalSessionInfo | null>(null);
  const [activeTab, setActiveTab] = useState<AdminSectionTab>('hours');
  const [programSubTab, setProgramSubTab] = useState<'activities' | 'events'>('activities');

  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [loadingCms, setLoadingCms] = useState(false);

  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const showFeedback = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
    window.setTimeout(() => setFeedback(null), 6000);
  }, []);

  const loadSession = useCallback(async () => {
    setCheckingSession(true);
    try {
      const headers: Record<string, string> = {};
      const token = getInMemoryPortalToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      const resp = await fetch('/api/auth/session', {
        headers,
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await resp.json().catch(() => ({}))) as {
        authenticated?: boolean;
        role?: 'admin' | 'superadmin';
        subject?: string;
        displayName?: string;
        expiresAt?: string;
      };
      if (resp.ok && data.authenticated && data.role === 'admin' && data.subject) {
        setInMemoryPortalRole('admin');
        setSession({
          role: 'admin',
          subject: data.subject,
          displayName: data.displayName || data.subject,
          expiresAt: data.expiresAt,
        });
      } else {
        setSession(null);
      }
    } catch {
      setSession(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const loadAllowedCmsData = useCallback(async () => {
    if (!session || session.role !== 'admin') return;
    setLoadingCms(true);
    try {
      const [galServer, actServer, pubAlbums, pubItems, pubActs, pubEvts] = await Promise.all([
        portalFetch<{
          albums: GalleryAlbum[];
          items: GalleryItem[];
          deletedAlbumIds: string[];
          deletedItemIds: string[];
        }>('/api/admin/gallery'),
        portalFetch<{
          activities: NssActivity[];
          events: NssEvent[];
          deletedActivityIds: string[];
          deletedEventIds: string[];
        }>('/api/admin/activities'),
        fetchPublishedAlbums(80).catch(() => [] as GalleryAlbum[]),
        fetchPublishedGalleryItems(160).catch(() => [] as GalleryItem[]),
        fetchPublishedActivities(80).catch(() => [] as NssActivity[]),
        fetchPublishedEvents(80).catch(() => [] as NssEvent[]),
      ]);

      setAlbums(mergeById(galServer.albums || [], pubAlbums, galServer.deletedAlbumIds || []));
      setGalleryItems(
        mergeById(galServer.items || [], pubItems, galServer.deletedItemIds || [])
      );
      setActivities(
        mergeById(actServer.activities || [], pubActs, actServer.deletedActivityIds || [])
      );
      setEvents(mergeById(actServer.events || [], pubEvts, actServer.deletedEventIds || []));
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : 'Unable to load coordinator content lists.',
        true
      );
    } finally {
      setLoadingCms(false);
    }
  }, [session, showFeedback]);

  useEffect(() => {
    if (session?.role === 'admin') {
      void loadAllowedCmsData();
    }
  }, [session, loadAllowedCmsData]);

  const handleAuthenticated = (nextSession: PortalSessionInfo) => {
    setInMemoryPortalRole('admin');
    setSession(nextSession);
  };

  const handleLogout = async () => {
    try {
      await portalFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error on logout
    }
    setInMemoryPortalToken(null, null);
    setSession(null);
    navigate('/', { replace: true });
  };

  const handleRefreshPortalAndSite = async () => {
    await Promise.all([loadAllowedCmsData(), onRefreshSiteContent()]);
  };

  // Unauthenticated or wrong role -> homepage background + centered Admin login modal
  if (!session || session.role !== 'admin') {
    return (
      <div className="relative">
        <HomePage
          heroSlides={heroSlides}
          objectives={objectives}
          collaborators={collaborators}
          professorMessages={professorMessages}
          statistics={statistics}
        />
        {checkingSession ? (
          <div className="fixed inset-0 z-50 bg-[#14213D]/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 shadow-xl flex items-center gap-3 text-sm font-semibold text-[#14213D]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#D71920]" aria-hidden="true" />
              <span>Verifying Admin session...</span>
            </div>
          </div>
        ) : (
          <PortalLoginModal
            mode="admin"
            onAuthenticated={handleAuthenticated}
            onCancel={() => navigate('/', { replace: true })}
          />
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#F3F5F7] min-h-[82vh] pb-14">
      <header className="bg-[#14213D] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#D4A017]">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>NSS GEC Godda · Coordinator Admin Portal</span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white">
              Coordinator Management Workspace
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Signed in as <strong className="text-white">{session.displayName}</strong> (ID:{' '}
              <span className="font-mono text-[#D4A017]">{session.subject}</span>) · Restricted
              Coordinator Access
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Website</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-[#14213D] hover:bg-slate-100 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Strict 3-Module Coordinator Navigation */}
        <nav
          aria-label="Admin Coordinator Sections"
          className="bg-white border border-slate-200 rounded-xl p-1.5 inline-flex flex-wrap gap-1.5 shadow-xs"
        >
          {(
            [
              {
                key: 'hours',
                label: 'Volunteers & Service Hours',
                icon: Clock,
              },
              {
                key: 'gallery',
                label: 'Gallery Photos & Albums',
                icon: Image,
              },
              {
                key: 'activities',
                label: 'Routine Activities & Events',
                icon: FileText,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D71920] text-white'
                    : 'text-[#14213D] hover:bg-[#F3F5F7]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {feedback && (
          <div
            role={feedback.isError ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border flex items-center justify-between gap-3 ${
              feedback.isError
                ? 'bg-red-50 text-[#D71920] border-red-200'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.msg}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'hours' && <CoordinatorHoursManager onFeedback={showFeedback} />}

        {activeTab === 'gallery' && (
          <div className="space-y-4">
            {loadingCms && (
              <p className="text-xs text-[#6B7280]">Refreshing gallery records...</p>
            )}
            <AdminGalleryPanel
              albums={albums}
              items={galleryItems}
              onRefresh={handleRefreshPortalAndSite}
              onFeedback={showFeedback}
            />
          </div>
        )}

        {activeTab === 'activities' && (
          <div className="space-y-5">
            <div className="inline-flex gap-1 bg-white border border-slate-200 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setProgramSubTab('activities')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  programSubTab === 'activities'
                    ? 'bg-[#14213D] text-white'
                    : 'text-[#4B5563] hover:text-[#14213D]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Routine Activities ({activities.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setProgramSubTab('events')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  programSubTab === 'events'
                    ? 'bg-[#14213D] text-white'
                    : 'text-[#4B5563] hover:text-[#14213D]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Events &amp; Schedules ({events.length})</span>
              </button>
            </div>

            {programSubTab === 'activities' ? (
              <AdminActivitiesPanel
                activities={activities}
                onRefresh={handleRefreshPortalAndSite}
                onFeedback={showFeedback}
              />
            ) : (
              <AdminEventsPanel
                events={events}
                registrations={[]}
                canExportSensitive={false}
                onRefresh={handleRefreshPortalAndSite}
                onFeedback={showFeedback}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
