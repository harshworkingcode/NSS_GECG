import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock,
  FileText,
  HelpCircle,
  Home,
  Image,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { fetchAllAdminCollections } from '../firebase/services';
import type {
  Achievement,
  AttendanceRecord,
  BlogPost,
  BloodDonorPledge,
  CertificateRecord,
  CertificateTemplate,
  CollaboratorItem,
  ContactMessage,
  EventRegistration,
  FaqItem,
  GalleryAlbum,
  GalleryItem,
  HeroSlideItem,
  HourAuditLog,
  LatestUpdateItem,
  MerchandiseOrder,
  MerchandiseProduct,
  NssActivity,
  NssEvent,
  NssNotice,
  NssObjectiveItem,
  ProfessorMessageItem,
  ServiceHoursRulesConfig,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
  TeamMember,
  VolunteerProfile,
} from '../types/nss';
import { DEFAULT_SERVICE_HOURS_RULES } from '../utils/hours';
import {
  getInMemoryPortalToken,
  portalFetch,
  setInMemoryPortalRole,
  setInMemoryPortalToken,
} from '../utils/portalApi';
import { HomePage } from './HomePage';
import { PortalLoginModal, type PortalSessionInfo } from '../components/PortalLoginModal';
import { AdminOverviewAnalytics, type AdminTabKey } from '../components/admin/AdminOverviewAnalytics';
import { AdminManagementPanel } from '../components/admin/AdminManagementPanel';
import { CoordinatorHoursManager } from '../components/admin/CoordinatorHoursManager';
import { SuperadminRazorpayConfigCard } from '../components/admin/SuperadminRazorpayConfigCard';
import {
  AdminActivitiesPanel,
  AdminAttendancePanel,
  AdminEventsPanel,
} from '../components/admin/AdminProgramsPanels';
import { AdminServiceHoursPanel } from '../components/admin/AdminServiceHoursPanel';
import {
  AdminCertificatesPanel,
  AdminVolunteersPanel,
} from '../components/admin/AdminVolunteersCertificatesPanels';
import {
  AdminAchievementsPanel,
  AdminCommunicationsPanel,
  AdminContentPanel,
  AdminGalleryPanel,
  AdminNoticesPanel,
  AdminTeamPanel,
} from '../components/admin/AdminCmsCommsPanels';
import { AdminBlogFaqPanel } from '../components/admin/AdminBlogFaqPanel';
import { AdminMerchandisePanel } from '../components/admin/AdminMerchandisePanel';
import { AdminLatestUpdatesPanel } from '../components/admin/AdminLatestUpdatesPanel';

export interface SuperadminPortalPageProps {
  settings: SiteSettings;
  statistics: SiteStatistics;
  contactInfo: SiteContactInfo;
  legalContent: SiteLegalContent;
  heroSlides: HeroSlideItem[];
  objectives: NssObjectiveItem[];
  collaborators: CollaboratorItem[];
  professorMessages: ProfessorMessageItem[];
  onRefreshSiteContent: () => Promise<void>;
}

type SuperadminTabKey = AdminTabKey | 'adminManagement' | 'hoursLedger';

interface SidebarGroup {
  id: string;
  title: string;
  items: { key: SuperadminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'grp_overview',
    title: 'Overview',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard },
      { key: 'analytics', label: 'Visitor Analytics', icon: BarChart3 },
    ],
  },
  {
    id: 'grp_admins',
    title: 'Access & Admins',
    items: [
      { key: 'adminManagement', label: 'Admin Management', icon: Shield },
    ],
  },
  {
    id: 'grp_hours',
    title: 'Volunteers & Hours',
    items: [
      { key: 'hoursLedger', label: 'My Hours & CSV Ledger', icon: Clock },
      { key: 'volunteers', label: 'Volunteer Registry', icon: Users },
      { key: 'serviceHours', label: 'Hours Rules & Audit', icon: CheckSquare },
    ],
  },
  {
    id: 'grp_programs',
    title: 'Activities & Events',
    items: [
      { key: 'activities', label: 'Activities & Reports', icon: FileText },
      { key: 'events', label: 'Events & Schedules', icon: Calendar },
      { key: 'attendance', label: 'Event Attendance', icon: CheckSquare },
    ],
  },
  {
    id: 'grp_content',
    title: 'Website & Content',
    items: [
      { key: 'content', label: 'Homepage Sections & Settings', icon: Settings },
      { key: 'latestUpdates', label: 'Latest Updates', icon: Megaphone },
      { key: 'notices', label: 'Notices & Circulars', icon: Bell },
      { key: 'gallery', label: 'Digital Gallery', icon: Image },
      { key: 'team', label: 'Team Directory', icon: Users },
      { key: 'achievements', label: 'Achievements', icon: Trophy },
      { key: 'blog', label: 'Blog & Articles', icon: BookOpen },
      { key: 'faqs', label: 'FAQ Knowledge Base', icon: HelpCircle },
    ],
  },
  {
    id: 'grp_store',
    title: 'Store & Razorpay',
    items: [
      { key: 'merchandise', label: 'Merchandise & Razorpay', icon: ShoppingBag },
    ],
  },
  {
    id: 'grp_records',
    title: 'Certificates & Support',
    items: [
      { key: 'certificates', label: 'Certificates & Verify', icon: Award },
      { key: 'communications', label: 'Blood Donors & Messages', icon: MessageSquare },
    ],
  },
];

const ALL_SIDEBAR_ITEMS = SIDEBAR_GROUPS.flatMap((g) => g.items);

export const SuperadminPortalPage: React.FC<SuperadminPortalPageProps> = ({
  settings,
  statistics,
  contactInfo,
  legalContent,
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
  onRefreshSiteContent,
}) => {
  const navigate = useNavigate();

  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<PortalSessionInfo | null>(null);
  const [activeTab, setActiveTab] = useState<SuperadminTabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SIDEBAR_GROUPS.map((g) => [g.id, true]))
  );
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const [volunteers, setVolunteers] = useState<VolunteerProfile[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [hourAuditLogs, setHourAuditLogs] = useState<HourAuditLog[]>([]);
  const [serviceHoursRules, setServiceHoursRules] = useState<ServiceHoursRulesConfig>(
    DEFAULT_SERVICE_HOURS_RULES
  );
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [latestUpdates, setLatestUpdates] = useState<LatestUpdateItem[]>([]);
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [notices, setNotices] = useState<NssNotice[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [merchandiseProducts, setMerchandiseProducts] = useState<MerchandiseProduct[]>([]);
  const [merchandiseOrders, setMerchandiseOrders] = useState<MerchandiseOrder[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [bloodDonors, setBloodDonors] = useState<BloodDonorPledge[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);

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
      if (resp.ok && data.authenticated && data.role === 'superadmin' && data.subject) {
        setInMemoryPortalRole('superadmin');
        setSession({
          role: 'superadmin',
          subject: data.subject,
          displayName: data.displayName || 'Superadmin',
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

  const loadData = useCallback(async () => {
    if (!session || session.role !== 'superadmin') return;
    setInMemoryPortalRole('superadmin');
    setLoadingData(true);
    try {
      const data = await fetchAllAdminCollections();
      setVolunteers(data.volunteers);
      setEvents(data.events);
      setRegistrations(data.registrations);
      setAttendance(data.attendance);
      setHourAuditLogs(data.hourAuditLogs);
      setServiceHoursRules(data.serviceHoursRules);
      setActivities(data.activities);
      setLatestUpdates(data.latestUpdates);
      setAlbums(data.albums);
      setGalleryItems(data.galleryItems);
      setNotices(data.notices);
      setAchievements(data.achievements);
      setTeam(data.team);
      setBlogPosts(data.blogPosts);
      setFaqs(data.faqs);
      setMerchandiseProducts(data.merchandiseProducts);
      setMerchandiseOrders(data.merchandiseOrders);
      setTemplates(data.templates);
      setCertificates(data.certificates);
      setBloodDonors(data.bloodDonors);
      setMessages(data.messages);
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : 'Unable to load Superadmin data collections.',
        true
      );
    } finally {
      setLoadingData(false);
    }
  }, [session, showFeedback]);

  useEffect(() => {
    if (session?.role === 'superadmin') {
      void loadData();
    }
  }, [session, loadData]);

  const handleAuthenticated = (nextSession: PortalSessionInfo) => {
    setInMemoryPortalRole('superadmin');
    setSession(nextSession);
  };

  const handleLogout = async () => {
    try {
      await portalFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setInMemoryPortalToken(null, null);
    setSession(null);
    navigate('/', { replace: true });
  };

  const handleRefreshAll = async () => {
    await Promise.all([loadData(), onRefreshSiteContent()]);
  };

  const filteredGroups = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    if (!q) return SIDEBAR_GROUPS;
    return SIDEBAR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarQuery]);

  // Unauthenticated or non-superadmin -> render homepage background + Superadmin modal login
  if (!session || session.role !== 'superadmin') {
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
              <span>Verifying Superadmin session...</span>
            </div>
          </div>
        ) : (
          <PortalLoginModal
            mode="superadmin"
            onAuthenticated={handleAuthenticated}
            onCancel={() => navigate('/', { replace: true })}
          />
        )}
      </div>
    );
  }

  const activeNavItem = ALL_SIDEBAR_ITEMS.find((item) => item.key === activeTab);

  return (
    <div className="min-h-screen bg-[#F3F5F7] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#14213D] text-white px-4 py-3 flex items-center justify-between">
        <div>
          <p className="font-heading text-sm font-bold">NSS GEC Godda — Superadmin</p>
          <p className="text-[11px] text-slate-300">{activeNavItem?.label}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          className="p-2 rounded-md border border-slate-600 text-white"
          aria-label="Toggle superadmin sidebar"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } lg:flex w-full lg:w-64 bg-[#14213D] text-white shrink-0 flex-col justify-between`}
      >
        <div className="p-4 space-y-4">
          <div className="hidden lg:block px-2 pt-2 pb-3 border-b border-[#1E3158]">
            <p className="font-heading text-base font-bold text-white">Superadmin Portal</p>
            <p className="text-[11px] text-[#D4A017] font-semibold uppercase tracking-wider mt-0.5">
              Full Institutional Control
            </p>
            <p className="text-xs text-slate-300 truncate mt-1">{session.subject}</p>
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Filter modules..."
              aria-label="Filter superadmin modules"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#1E3158] border border-slate-600/60 rounded-md text-white placeholder-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <nav className="space-y-2" aria-label="Superadmin sections">
            {filteredGroups.map((group) => {
              const isOpen = sidebarQuery.trim().length > 0 ? true : openGroups[group.id] !== false;
              return (
                <div key={group.id} className="space-y-0.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                    }
                    className="w-full flex items-center justify-between px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white transition-colors"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setActiveTab(item.key);
                              setSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors text-left cursor-pointer ${
                              isActive
                                ? 'bg-[#D71920] text-white font-semibold'
                                : 'text-slate-200 hover:bg-[#1E3158] hover:text-white'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#1E3158] space-y-2">
          <Link
            to="/"
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#1E3158] rounded-md"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Return to Website</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#1E3158] rounded-md cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#14213D]">
              {activeNavItem?.label}
            </h1>
            <p className="text-xs text-[#6B7280]">
              NSS Government Engineering College Godda · Superadmin Portal ({session.subject})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('adminManagement')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14213D] hover:bg-[#1E3158] text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
              <span>Manage Admins</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRefreshAll()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{loadingData ? 'Refreshing...' : 'Refresh Records'}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role={feedback.isError ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-lg border text-xs font-semibold flex items-center justify-between gap-3 ${
              feedback.isError
                ? 'bg-red-50 border-red-200 text-[#D71920]'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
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
              aria-label="Dismiss message"
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {(activeTab === 'overview' || activeTab === 'analytics') && (
          <AdminOverviewAnalytics
            mode={activeTab}
            userRole="super_admin"
            volunteers={volunteers}
            activities={activities}
            events={events}
            attendance={attendance}
            certificates={certificates}
            messages={messages}
            serviceHoursRules={serviceHoursRules}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'adminManagement' && <AdminManagementPanel onFeedback={showFeedback} />}

        {activeTab === 'hoursLedger' && <CoordinatorHoursManager onFeedback={showFeedback} />}

        {activeTab === 'volunteers' && (
          <AdminVolunteersPanel
            volunteers={volunteers}
            attendance={attendance}
            serviceHoursRules={serviceHoursRules}
            actorUid={session.subject}
            actorEmail={session.subject}
            actorRole="super_admin"
            canExportSensitive={true}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'events' && (
          <AdminEventsPanel
            events={events}
            registrations={registrations}
            canExportSensitive={true}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'attendance' && (
          <AdminAttendancePanel
            events={events}
            registrations={registrations}
            volunteers={volunteers}
            attendance={attendance}
            serviceHoursRules={serviceHoursRules}
            markedByUid={session.subject}
            actorEmail={session.subject}
            actorRole="super_admin"
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'serviceHours' && (
          <AdminServiceHoursPanel
            volunteers={volunteers}
            events={events}
            attendance={attendance}
            hourAuditLogs={hourAuditLogs}
            serviceHoursRules={serviceHoursRules}
            actorUid={session.subject}
            actorEmail={session.subject}
            actorRole="super_admin"
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'certificates' && (
          <AdminCertificatesPanel
            templates={templates}
            certificates={certificates}
            events={events}
            attendance={attendance}
            volunteers={volunteers}
            settings={settings}
            issuedByUid={session.subject}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'activities' && (
          <AdminActivitiesPanel
            activities={activities}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'gallery' && (
          <AdminGalleryPanel
            albums={albums}
            items={galleryItems}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'latestUpdates' && (
          <AdminLatestUpdatesPanel
            updates={latestUpdates}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'notices' && (
          <AdminNoticesPanel
            notices={notices}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {(activeTab === 'blog' || activeTab === 'faqs') && (
          <AdminBlogFaqPanel
            mode={activeTab}
            blogPosts={blogPosts}
            faqs={faqs}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'achievements' && (
          <AdminAchievementsPanel
            achievements={achievements}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'merchandise' && (
          <div className="space-y-6">
            <AdminMerchandisePanel
              products={merchandiseProducts}
              orders={merchandiseOrders}
              updatedByUid={session.subject}
              canExportSensitive={true}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
            <SuperadminRazorpayConfigCard onFeedback={showFeedback} />
          </div>
        )}

        {activeTab === 'team' && (
          <AdminTeamPanel
            team={team}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'content' && (
          <AdminContentPanel
            settings={settings}
            statistics={statistics}
            contactInfo={contactInfo}
            legalContent={legalContent}
            heroSlides={heroSlides}
            objectives={objectives}
            collaborators={collaborators}
            professorMessages={professorMessages}
            updatedByUid={session.subject}
            onRefreshSiteContent={onRefreshSiteContent}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'communications' && (
          <AdminCommunicationsPanel
            messages={messages}
            bloodDonors={bloodDonors}
            canExportSensitive={true}
            onRefresh={handleRefreshAll}
            onFeedback={showFeedback}
          />
        )}
      </div>
    </div>
  );
};
