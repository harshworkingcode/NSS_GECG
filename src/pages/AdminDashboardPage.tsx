import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  Image,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import { fetchAllAdminCollections, lockInitialSetupIfUnlocked } from '../firebase/services';
import type {
  Achievement,
  AdminRoleRecord,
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
import { canExportSensitiveData } from '../utils/security';
import { AdminOverviewAnalytics, type AdminTabKey } from '../components/admin/AdminOverviewAnalytics';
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
  AdminRolesTranslationsPanel,
  AdminTeamPanel,
} from '../components/admin/AdminCmsCommsPanels';
import { AdminBlogFaqPanel } from '../components/admin/AdminBlogFaqPanel';
import { AdminMerchandisePanel } from '../components/admin/AdminMerchandisePanel';
import { AdminLatestUpdatesPanel } from '../components/admin/AdminLatestUpdatesPanel';

interface AdminDashboardPageProps {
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

interface SidebarGroup {
  id: string;
  title: string;
  items: { key: AdminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'grp_overview',
    title: 'Overview',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard },
      { key: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    id: 'grp_volunteers',
    title: 'Volunteers',
    items: [{ key: 'volunteers', label: 'Volunteers', icon: Users }],
  },
  {
    id: 'grp_programs',
    title: 'Activities & Events',
    items: [
      { key: 'activities', label: 'Activities & Reports', icon: FileText },
      { key: 'events', label: 'Events & Schedules', icon: Calendar },
      { key: 'attendance', label: 'Mark Attendance', icon: CheckSquare },
      { key: 'serviceHours', label: 'Service Hours & Rules', icon: Clock },
    ],
  },
  {
    id: 'grp_content',
    title: 'Content',
    items: [
      { key: 'latestUpdates', label: 'Latest Updates', icon: Megaphone },
      { key: 'notices', label: 'Notice Board', icon: Bell },
      { key: 'gallery', label: 'Digital Gallery', icon: Image },
      { key: 'blog', label: 'Blog & Articles', icon: BookOpen },
      { key: 'faqs', label: 'FAQ Knowledge Base', icon: HelpCircle },
      { key: 'achievements', label: 'Achievements', icon: Trophy },
    ],
  },
  {
    id: 'grp_certs',
    title: 'Certificates',
    items: [{ key: 'certificates', label: 'Certificates & Verify', icon: Award }],
  },
  {
    id: 'grp_store',
    title: 'Merchandise & Orders',
    items: [{ key: 'merchandise', label: 'Store & Orders', icon: ShoppingBag }],
  },
  {
    id: 'grp_website',
    title: 'Website',
    items: [
      { key: 'content', label: 'Website Content & Stats', icon: Settings },
      { key: 'team', label: 'Team Directory', icon: Users },
    ],
  },
  {
    id: 'grp_admin',
    title: 'Administration',
    items: [
      { key: 'communications', label: 'Messages & Blood Donors', icon: MessageSquare },
      { key: 'roles', label: 'Roles & Languages', icon: Globe },
    ],
  },
];

const ALL_SIDEBAR_ITEMS = SIDEBAR_GROUPS.flatMap((g) => g.items);

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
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
  const {
    user,
    role,
    customClaimsRole,
    emailVerified,
    initialSetupLocked,
    isStaff,
    isSuperAdmin,
    loading: authLoading,
    verifyBackendSession,
    refreshAuthSession,
    logout,
  } = useAuth();
  const canExportSensitive = canExportSensitiveData(role);
  const [activeTab, setActiveTab] = useState<AdminTabKey>('overview');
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
  const [admins, setAdmins] = useState<AdminRoleRecord[]>([]);

  const loadData = useCallback(async () => {
    if (!isStaff || !emailVerified) return;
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
      setAdmins(data.admins);
    } catch (err) {
      setFeedback({
        msg: err instanceof Error ? err.message : 'Unable to load admin collections.',
        isError: true,
      });
    } finally {
      setLoadingData(false);
    }
  }, [isStaff, emailVerified]);

  useEffect(() => {
    if (isStaff && emailVerified) {
      void loadData();
    }
  }, [isStaff, emailVerified, loadData]);

  const showFeedback = (msg: string, isError = false) => {
    setFeedback({ msg, isError });
    window.setTimeout(() => setFeedback(null), 6000);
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

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F3F5F7]">
        <p className="text-sm text-[#6B7280]">Verifying administrative credentials...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!emailVerified || !isStaff) {
    return (
      <div className="min-h-[70vh] bg-[#F3F5F7] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-[#D71920] flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-xl font-bold text-[#14213D]">Staff Authorization Required</h1>
          <p className="text-sm text-[#6B7280]">
            Signed in as <span className="font-semibold text-[#14213D]">{user.email}</span>{' '}
            {!emailVerified
              ? '(Email address is unverified).'
              : `(Role: ${role || 'volunteer'}).`}{' '}
            Only verified Programme Officers and Administrators may access the admin dashboard.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/admin/login"
              className="flex-1 py-2 px-4 bg-[#14213D] text-white text-xs font-semibold rounded-md text-center"
            >
              Admin Login / Setup
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 py-2 px-4 border border-slate-300 text-[#252525] text-xs font-semibold rounded-md"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeNavItem = ALL_SIDEBAR_ITEMS.find((item) => item.key === activeTab);

  return (
    <div className="min-h-screen bg-[#F3F5F7] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#14213D] text-white px-4 py-3 flex items-center justify-between">
        <div>
          <p className="font-heading text-sm font-bold">NSS GEC Godda — Admin</p>
          <p className="text-[11px] text-slate-300">{activeNavItem?.label}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-md border border-slate-600 text-white"
          aria-label="Toggle admin sidebar"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Collapsible 8-Group Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } lg:flex w-full lg:w-64 bg-[#14213D] text-white shrink-0 flex-col justify-between`}
      >
        <div className="p-4 space-y-4">
          <div className="hidden lg:block px-2 pt-2 pb-3 border-b border-[#1E3158]">
            <p className="font-heading text-base font-bold text-white">NSS Admin Console</p>
            <p className="text-[11px] text-[#D4A017] font-semibold uppercase tracking-wider mt-0.5">
              {role?.replace('_', ' ')}
            </p>
            <p className="text-xs text-slate-300 truncate mt-1">{user.email}</p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Filter modules..."
              aria-label="Filter admin modules"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#1E3158] border border-slate-600/60 rounded-md text-white placeholder-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <nav className="space-y-2" aria-label="Admin sections">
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
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors text-left ${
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

        <div className="p-4 border-t border-[#1E3158]">
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-[#1E3158] rounded-md"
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
              NSS Government Engineering College Godda · Administrative Management Platform
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loadingData}
            className="px-3.5 py-2 bg-white border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md hover:bg-slate-50"
          >
            {loadingData ? 'Refreshing...' : 'Refresh Records'}
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 rounded-lg border text-xs font-semibold ${
              feedback.isError
                ? 'bg-red-50 border-red-200 text-[#D71920]'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {(activeTab === 'overview' || activeTab === 'analytics') && (
          <AdminOverviewAnalytics
            mode={activeTab}
            userRole={role || 'programme_officer'}
            volunteers={volunteers}
            activities={activities}
            events={events}
            attendance={attendance}
            certificates={certificates}
            messages={messages}
            serviceHoursRules={serviceHoursRules}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'volunteers' && (
          <AdminVolunteersPanel
            volunteers={volunteers}
            attendance={attendance}
            serviceHoursRules={serviceHoursRules}
            actorUid={user.uid}
            actorEmail={user.email || ''}
            actorRole={role || 'programme_officer'}
            canExportSensitive={canExportSensitive}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'events' && (
          <AdminEventsPanel
            events={events}
            registrations={registrations}
            canExportSensitive={canExportSensitive}
            onRefresh={loadData}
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
            markedByUid={user.uid}
            actorEmail={user.email || ''}
            actorRole={role || 'programme_officer'}
            onRefresh={loadData}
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
            actorUid={user.uid}
            actorEmail={user.email || ''}
            actorRole={role || 'programme_officer'}
            onRefresh={loadData}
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
            issuedByUid={user.uid}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'activities' && (
          <AdminActivitiesPanel
            activities={activities}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'gallery' && (
          <AdminGalleryPanel
            albums={albums}
            items={galleryItems}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'latestUpdates' && (
          <AdminLatestUpdatesPanel
            updates={latestUpdates}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'notices' && (
          <AdminNoticesPanel
            notices={notices}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {(activeTab === 'blog' || activeTab === 'faqs') && (
          <AdminBlogFaqPanel
            mode={activeTab}
            blogPosts={blogPosts}
            faqs={faqs}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'achievements' && (
          <AdminAchievementsPanel
            achievements={achievements}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'merchandise' && (
          <AdminMerchandisePanel
            products={merchandiseProducts}
            orders={merchandiseOrders}
            updatedByUid={user.uid}
            canExportSensitive={canExportSensitive}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'team' && (
          <AdminTeamPanel
            team={team}
            onRefresh={loadData}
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
            updatedByUid={user.uid}
            onRefreshSiteContent={onRefreshSiteContent}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'communications' && (
          <AdminCommunicationsPanel
            messages={messages}
            bloodDonors={bloodDonors}
            canExportSensitive={canExportSensitive}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'roles' && (
          <AdminRolesTranslationsPanel
            isSuperAdmin={isSuperAdmin}
            currentUid={user.uid}
            currentEmail={user.email || ''}
            customClaimsRole={customClaimsRole}
            initialSetupLocked={initialSetupLocked}
            admins={admins}
            onVerifySession={verifyBackendSession}
            onLockInitialSetup={async () => {
              await lockInitialSetupIfUnlocked();
              await refreshAuthSession();
            }}
            onRefresh={loadData}
            onFeedback={showFeedback}
          />
        )}
      </div>
    </div>
  );
};
