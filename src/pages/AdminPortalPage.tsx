import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Lock,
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
import { useAuth } from '../firebase/AuthContext';
import { subscribeToLiveAdminAccountAndPermissions } from '../firebase/adminRbacService';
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
import {
  DEFAULT_ADMIN_PERMISSIONS,
  normalizeAdminPermissionMap,
  resolveEffectiveAdminPermissions,
  type AdminPermissionKey,
  type AdminPermissionMap,
  type AdminPermissionOverrides,
} from '../utils/adminPermissions';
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
import { CoordinatorHoursManager } from '../components/admin/CoordinatorHoursManager';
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

export interface AdminPortalPageProps {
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

type AdminWorkspaceTabKey = AdminTabKey | 'hoursLedger';

interface SidebarGroup {
  id: string;
  title: string;
  items: {
    key: AdminWorkspaceTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    permissionKey?: AdminPermissionKey | 'content_composite';
  }[];
}

// Mirrors Superadmin Workspace navigation while excluding Access & Admins and Razorpay config
const ADMIN_SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'grp_overview',
    title: 'Overview',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutDashboard },
      { key: 'analytics', label: 'Visitor Analytics', icon: BarChart3 },
    ],
  },
  {
    id: 'grp_hours',
    title: 'Volunteers & Hours',
    items: [
      {
        key: 'hoursLedger',
        label: 'My Hours & CSV Ledger',
        icon: Clock,
        permissionKey: 'volunteers_hours',
      },
      {
        key: 'volunteers',
        label: 'Volunteer Registry',
        icon: Users,
        permissionKey: 'volunteers_hours',
      },
      {
        key: 'serviceHours',
        label: 'Hours Rules & Audit',
        icon: CheckSquare,
        permissionKey: 'volunteers_hours',
      },
    ],
  },
  {
    id: 'grp_programs',
    title: 'Activities & Events',
    items: [
      {
        key: 'activities',
        label: 'Activities & Reports',
        icon: FileText,
        permissionKey: 'activities_events',
      },
      {
        key: 'events',
        label: 'Events & Schedules',
        icon: Calendar,
        permissionKey: 'activities_events',
      },
      {
        key: 'attendance',
        label: 'Event Attendance',
        icon: CheckSquare,
        permissionKey: 'activities_events',
      },
    ],
  },
  {
    id: 'grp_content',
    title: 'Website & Content',
    items: [
      {
        key: 'content',
        label: 'Homepage Sections & Settings',
        icon: Settings,
        permissionKey: 'content_composite',
      },
      {
        key: 'latestUpdates',
        label: 'Latest Updates',
        icon: Megaphone,
        permissionKey: 'notices',
      },
      {
        key: 'notices',
        label: 'Notices & Circulars',
        icon: Bell,
        permissionKey: 'notices',
      },
      {
        key: 'gallery',
        label: 'Digital Gallery',
        icon: Image,
        permissionKey: 'gallery',
      },
      {
        key: 'team',
        label: 'Team Directory',
        icon: Users,
        permissionKey: 'support_contact',
      },
      {
        key: 'achievements',
        label: 'Achievements',
        icon: Trophy,
        permissionKey: 'objectives',
      },
      {
        key: 'blog',
        label: 'Blog & Articles',
        icon: BookOpen,
        permissionKey: 'support_contact',
      },
      {
        key: 'faqs',
        label: 'FAQ Knowledge Base',
        icon: HelpCircle,
        permissionKey: 'support_contact',
      },
      {
        key: 'merchandise',
        label: 'Merchandise Store & Pricing',
        icon: ShoppingBag,
        permissionKey: 'merchandise',
      },
    ],
  },
  {
    id: 'grp_certificates',
    title: 'Certificates',
    items: [
      {
        key: 'certificates',
        label: 'Certificates & Verify',
        icon: Award,
        permissionKey: 'certificates',
      },
    ],
  },
  {
    id: 'grp_support',
    title: 'Support',
    items: [
      {
        key: 'communications',
        label: 'Blood Donors & Messages',
        icon: MessageSquare,
        permissionKey: 'support_contact',
      },
    ],
  },
];

const ALL_ADMIN_SIDEBAR_ITEMS = ADMIN_SIDEBAR_GROUPS.flatMap((g) => g.items);

function isTabLocked(
  permissionKey: AdminPermissionKey | 'content_composite' | undefined,
  permissions: AdminPermissionMap
): boolean {
  if (!permissionKey) return false;
  if (permissionKey === 'content_composite') {
    return (
      !permissions.hero_banner &&
      !permissions.objectives &&
      !permissions.notices &&
      !permissions.support_contact &&
      !permissions.footer_navigation
    );
  }
  return !permissions[permissionKey];
}

export const AdminPortalPage: React.FC<AdminPortalPageProps> = ({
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
  const { user: firebaseUser, loading: authLoading, logout: firebaseLogout } = useAuth();
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const navigate = useNavigate();

  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<PortalSessionInfo | null>(null);
  const [permissions, setPermissions] = useState<AdminPermissionMap>({
    ...DEFAULT_ADMIN_PERMISSIONS,
  });
  const [liveGlobalPermissions, setLiveGlobalPermissions] = useState<AdminPermissionMap | null>(null);
  const [liveAccountOverrides, setLiveAccountOverrides] = useState<AdminPermissionOverrides | null>(null);
  const [activeTab, setActiveTab] = useState<AdminWorkspaceTabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ADMIN_SIDEBAR_GROUPS.map((g) => [g.id, true]))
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

  const syncPermissions = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      const activeUser = firebaseUserRef.current;
      if (activeUser) {
        try {
          const idToken = await activeUser.getIdToken();
          if (idToken) headers['X-Firebase-ID-Token'] = idToken;
        } catch {
          // Handled cleanly by 401 response if token is unavailable
        }
      }
      const res = await portalFetch<{
        permissions?: AdminPermissionMap;
        refreshedToken?: string;
      }>('/api/admin/permissions', { headers });
      if (res.refreshedToken) {
        setInMemoryPortalToken(res.refreshedToken, 'admin');
      }
      if (res.permissions) {
        setPermissions(normalizeAdminPermissionMap(res.permissions, DEFAULT_ADMIN_PERMISSIONS));
      }
    } catch (err) {
      const status = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : '';
      if (
        status === 401 ||
        status === 403 ||
        msg.includes('401') ||
        msg.includes('403') ||
        msg.toLowerCase().includes('disabled') ||
        msg.toLowerCase().includes('revoked')
      ) {
        setInMemoryPortalToken(null, null);
        setSession(null);
      }
    }
  }, []);

  const loadSession = useCallback(async () => {
    if (authLoading) return;
    setCheckingSession(true);
    try {
      const headers: Record<string, string> = {};
      const token = getInMemoryPortalToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const activeUser = firebaseUserRef.current;
      if (activeUser) {
        try {
          const idToken = await activeUser.getIdToken();
          if (idToken) headers['X-Firebase-ID-Token'] = idToken;
        } catch {
          // Proceed without live token; backend will reject unverified admin session
        }
      }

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
        permissions?: AdminPermissionMap;
        expiresAt?: string;
      };
      if (resp.ok && data.authenticated && data.role === 'admin' && data.subject) {
        setInMemoryPortalRole('admin');
        if (data.permissions) {
          setPermissions(
            normalizeAdminPermissionMap(data.permissions, DEFAULT_ADMIN_PERMISSIONS)
          );
        }
        setSession({
          role: 'admin',
          subject: data.subject,
          displayName: data.displayName || data.subject,
          permissions: data.permissions,
          expiresAt: data.expiresAt,
        });
      } else {
        setInMemoryPortalToken(null, null);
        setSession(null);
      }
    } catch {
      setInMemoryPortalToken(null, null);
      setSession(null);
    } finally {
      setCheckingSession(false);
    }
  }, [authLoading]);

  useEffect(() => {
    if (!authLoading) {
      void loadSession();
    }
  }, [authLoading, loadSession]);

  const loadData = useCallback(async () => {
    if (!session || session.role !== 'admin') return;
    setInMemoryPortalRole('admin');
    setLoadingData(true);
    try {
      const [data] = await Promise.all([fetchAllAdminCollections(), syncPermissions()]);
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
        err instanceof Error ? err.message : 'Unable to load Admin Workspace collections.',
        true
      );
    } finally {
      setLoadingData(false);
    }
  }, [session, showFeedback, syncPermissions]);

  useEffect(() => {
    if (session?.role === 'admin') {
      void loadData();
    }
  }, [session, loadData]);

  // Real-time Firestore listener for live permission locks & instant revocation when Superadmin disables/deletes account
  useEffect(() => {
    if (!session || session.role !== 'admin' || !firebaseUser?.uid) return;
    const revokeAndLogout = () => {
      void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
      void firebaseLogout('Your Admin access was disabled or revoked by the Superadmin.').catch(() => undefined);
      setInMemoryPortalToken(null, null);
      setSession(null);
    };

    const unsubscribe = subscribeToLiveAdminAccountAndPermissions({
      uid: firebaseUser.uid,
      onAccountSnapshot: ({ exists, disabled, permissionOverrides }) => {
        if (!exists || disabled) {
          revokeAndLogout();
          return;
        }
        setLiveAccountOverrides(permissionOverrides);
      },
      onGlobalPermissionsSnapshot: (globalPerms) => {
        setLiveGlobalPermissions(globalPerms);
      },
      onPermissionRevoked: revokeAndLogout,
    });
    return () => unsubscribe();
  }, [session, firebaseUser?.uid, firebaseLogout]);

  useEffect(() => {
    if (!liveGlobalPermissions && !liveAccountOverrides) return;
    setPermissions((prev) =>
      resolveEffectiveAdminPermissions(
        liveGlobalPermissions || prev,
        liveAccountOverrides || {}
      )
    );
    void syncPermissions();
  }, [liveGlobalPermissions, liveAccountOverrides, syncPermissions]);

  // Real-time permission sync on tab focus & periodic poll so Superadmin changes lock/unlock live
  useEffect(() => {
    if (!session || session.role !== 'admin') return;
    const handleFocus = () => {
      void syncPermissions();
    };
    window.addEventListener('focus', handleFocus);
    const intervalId = window.setInterval(() => {
      void syncPermissions();
    }, 10_000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(intervalId);
    };
  }, [session, syncPermissions]);

  const handleAuthenticated = (nextSession: PortalSessionInfo) => {
    setInMemoryPortalRole('admin');
    if (nextSession.permissions) {
      setPermissions(
        normalizeAdminPermissionMap(nextSession.permissions, DEFAULT_ADMIN_PERMISSIONS)
      );
    }
    setSession(nextSession);
  };

  const handleLogout = async () => {
    try {
      await portalFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error on logout
    }
    try {
      await firebaseLogout();
    } catch {
      // Ignore Firebase signOut error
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
    if (!q) return ADMIN_SIDEBAR_GROUPS;
    return ADMIN_SIDEBAR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarQuery]);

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

  const activeNavItem = ALL_ADMIN_SIDEBAR_ITEMS.find((item) => item.key === activeTab);
  const activeTabLocked = isTabLocked(activeNavItem?.permissionKey, permissions);

  const renderWithSectionLock = (
    locked: boolean,
    label: string,
    children: React.ReactNode
  ): React.ReactNode => {
    if (!locked) return children;
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs font-semibold"
        >
          <Lock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          <span>
            Locked by Superadmin: Editing inside <strong>{label}</strong> is currently disabled
            for your Admin account.
          </span>
        </div>
        <fieldset disabled className="opacity-70 space-y-6">
          {children}
        </fieldset>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F3F5F7] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#14213D] text-white px-4 py-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#D4A017]">
            ADMIN PORTAL
          </p>
          <p className="font-heading text-sm font-bold">Admin Workspace</p>
          <p className="text-[11px] text-slate-300">{activeNavItem?.label}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          className="p-2 rounded-md border border-slate-600 text-white"
          aria-label="Toggle admin sidebar"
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
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#D4A017]">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ADMIN PORTAL</span>
            </div>
            <p className="font-heading text-base font-bold text-white mt-0.5">Admin Workspace</p>
            <p className="text-xs text-slate-300 truncate mt-1">
              {session.displayName} ({session.subject})
            </p>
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
              aria-label="Filter admin modules"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#1E3158] border border-slate-600/60 rounded-md text-white placeholder-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <nav className="space-y-2" aria-label="Admin Workspace sections">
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
                        const locked = isTabLocked(item.permissionKey, permissions);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setActiveTab(item.key);
                              setSidebarOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors text-left cursor-pointer ${
                              isActive
                                ? 'bg-[#D71920] text-white font-semibold'
                                : locked
                                  ? 'text-slate-400 hover:bg-[#1E3158] hover:text-slate-200'
                                  : 'text-slate-200 hover:bg-[#1E3158] hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {locked && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-black/25 text-amber-200 shrink-0">
                                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                <span>Locked</span>
                              </span>
                            )}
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
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#14213D] text-[#D4A017] text-[10px] font-bold uppercase tracking-widest">
              <Shield className="w-3 h-3" aria-hidden="true" />
              <span>ADMIN PORTAL</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-2xl font-bold text-[#14213D]">
                Admin Workspace
              </h1>
              {activeNavItem && (
                <span className="text-sm font-semibold text-[#6B7280]">
                  · {activeNavItem.label}
                </span>
              )}
              {activeTabLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">
              Signed in as <strong className="text-[#14213D]">{session.displayName}</strong> (ID:{' '}
              <span className="font-mono font-semibold text-[#14213D]">{session.subject}</span>)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            userRole="admin"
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

        {activeTab === 'hoursLedger' &&
          renderWithSectionLock(
            !permissions.volunteers_hours,
            'My Hours & CSV Ledger',
            <CoordinatorHoursManager onFeedback={showFeedback} />
          )}

        {activeTab === 'volunteers' &&
          renderWithSectionLock(
            !permissions.volunteers_hours,
            'Volunteer Registry',
            <AdminVolunteersPanel
              volunteers={volunteers}
              attendance={attendance}
              serviceHoursRules={serviceHoursRules}
              actorUid={session.subject}
              actorEmail={session.subject}
              actorRole="admin"
              canExportSensitive={true}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'events' &&
          renderWithSectionLock(
            !permissions.activities_events,
            'Events & Schedules',
            <AdminEventsPanel
              events={events}
              registrations={registrations}
              canExportSensitive={true}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'attendance' &&
          renderWithSectionLock(
            !permissions.activities_events,
            'Event Attendance',
            <AdminAttendancePanel
              events={events}
              registrations={registrations}
              volunteers={volunteers}
              attendance={attendance}
              serviceHoursRules={serviceHoursRules}
              markedByUid={session.subject}
              actorEmail={session.subject}
              actorRole="admin"
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'serviceHours' &&
          renderWithSectionLock(
            !permissions.volunteers_hours,
            'Hours Rules & Audit',
            <AdminServiceHoursPanel
              volunteers={volunteers}
              events={events}
              attendance={attendance}
              hourAuditLogs={hourAuditLogs}
              serviceHoursRules={serviceHoursRules}
              actorUid={session.subject}
              actorEmail={session.subject}
              actorRole="admin"
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'certificates' &&
          renderWithSectionLock(
            !permissions.certificates,
            'Certificates & Verify',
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

        {activeTab === 'activities' &&
          renderWithSectionLock(
            !permissions.activities_events,
            'Activities & Reports',
            <AdminActivitiesPanel
              activities={activities}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'gallery' &&
          renderWithSectionLock(
            !permissions.gallery,
            'Digital Gallery',
            <AdminGalleryPanel
              albums={albums}
              items={galleryItems}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'latestUpdates' &&
          renderWithSectionLock(
            !permissions.notices,
            'Latest Updates',
            <AdminLatestUpdatesPanel
              updates={latestUpdates}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'notices' &&
          renderWithSectionLock(
            !permissions.notices,
            'Notices & Circulars',
            <AdminNoticesPanel
              notices={notices}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {(activeTab === 'blog' || activeTab === 'faqs') &&
          renderWithSectionLock(
            !permissions.support_contact,
            activeTab === 'blog' ? 'Blog & Articles' : 'FAQ Knowledge Base',
            <AdminBlogFaqPanel
              mode={activeTab}
              blogPosts={blogPosts}
              faqs={faqs}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'achievements' &&
          renderWithSectionLock(
            !permissions.objectives,
            'Achievements',
            <AdminAchievementsPanel
              achievements={achievements}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'merchandise' &&
          renderWithSectionLock(
            !permissions.merchandise,
            'Merchandise Store & Pricing',
            <AdminMerchandisePanel
              products={merchandiseProducts}
              orders={merchandiseOrders}
              updatedByUid={session.subject}
              canExportSensitive={true}
              onRefresh={handleRefreshAll}
              onFeedback={showFeedback}
            />
          )}

        {activeTab === 'team' &&
          renderWithSectionLock(
            !permissions.support_contact,
            'Team Directory',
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
            permissions={permissions}
            onRefreshSiteContent={onRefreshSiteContent}
            onFeedback={showFeedback}
          />
        )}

        {activeTab === 'communications' &&
          renderWithSectionLock(
            !permissions.support_contact,
            'Blood Donors & Messages',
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
