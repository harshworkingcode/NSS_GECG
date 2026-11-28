import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  FileText,
  Globe,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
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
  BloodDonorPledge,
  CertificateRecord,
  CertificateTemplate,
  ContactMessage,
  EventRegistration,
  GalleryAlbum,
  GalleryItem,
  NssActivity,
  NssEvent,
  NssNotice,
  SiteContactInfo,
  SiteLegalContent,
  SiteSettings,
  SiteStatistics,
  TeamMember,
  VolunteerApplication,
  VolunteerProfile,
} from '../types/nss';
import { canExportSensitiveData } from '../utils/security';
import { AdminOverviewAnalytics, type AdminTabKey } from '../components/admin/AdminOverviewAnalytics';
import {
  AdminActivitiesPanel,
  AdminAttendancePanel,
  AdminEventsPanel,
} from '../components/admin/AdminProgramsPanels';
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

interface AdminDashboardPageProps {
  settings: SiteSettings;
  statistics: SiteStatistics;
  contactInfo: SiteContactInfo;
  legalContent: SiteLegalContent;
  onRefreshSiteContent: () => Promise<void>;
}

const SIDEBAR_ITEMS: { key: AdminTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'volunteers', label: 'Volunteers & Applications', icon: Users },
  { key: 'events', label: 'Events & Registrations', icon: Calendar },
  { key: 'attendance', label: 'Attendance & Hours', icon: CheckSquare },
  { key: 'certificates', label: 'Certificates & Verify', icon: Award },
  { key: 'activities', label: 'Activities & Reports', icon: FileText },
  { key: 'gallery', label: 'Digital Gallery', icon: Image },
  { key: 'notices', label: 'Notice Board', icon: Bell },
  { key: 'achievements', label: 'Achievements', icon: Trophy },
  { key: 'team', label: 'Team Directory', icon: Users },
  { key: 'content', label: 'Website Content & Stats', icon: Settings },
  { key: 'communications', label: 'Messages & Blood Donors', icon: MessageSquare },
  { key: 'roles', label: 'Roles & Languages', icon: Globe },
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  settings,
  statistics,
  contactInfo,
  legalContent,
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
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const [applications, setApplications] = useState<VolunteerApplication[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerProfile[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [notices, setNotices] = useState<NssNotice[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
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
      setApplications(data.applications);
      setVolunteers(data.volunteers);
      setEvents(data.events);
      setRegistrations(data.registrations);
      setAttendance(data.attendance);
      setActivities(data.activities);
      setAlbums(data.albums);
      setGalleryItems(data.galleryItems);
      setNotices(data.notices);
      setAchievements(data.achievements);
      setTeam(data.team);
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

  const activeNavItem = SIDEBAR_ITEMS.find((item) => item.key === activeTab);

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

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 bg-[#14213D] text-white shrink-0 flex flex-col justify-between`}
      >
        <div className="p-4 space-y-6">
          <div className="hidden lg:block px-2 pt-2 pb-4 border-b border-[#1E3158]">
            <p className="font-heading text-base font-bold text-white">NSS Admin Console</p>
            <p className="text-[11px] text-[#D4A017] font-semibold uppercase tracking-wider mt-0.5">
              {role?.replace('_', ' ')}
            </p>
            <p className="text-xs text-slate-300 truncate mt-1">{user.email}</p>
          </div>

          <nav className="space-y-1" aria-label="Admin sections">
            {SIDEBAR_ITEMS.map((item) => {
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
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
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
            <LogOut className="w-4 h-4" />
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
            volunteers={volunteers}
            applications={applications}
            activities={activities}
            events={events}
            attendance={attendance}
            certificates={certificates}
            messages={messages}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'volunteers' && (
          <AdminVolunteersPanel
            applications={applications}
            volunteers={volunteers}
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
            markedByUid={user.uid}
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

        {activeTab === 'notices' && (
          <AdminNoticesPanel
            notices={notices}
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
