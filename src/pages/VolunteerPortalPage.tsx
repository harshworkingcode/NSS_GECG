import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, Calendar, CheckCircle2, Clock, Download, LogOut, User } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import {
  cancelEventRegistration,
  fetchPublishedEvents,
  fetchVolunteerPortalData,
  markNotificationRead,
  registerForEvent,
  updateOwnVolunteerProfile,
} from '../firebase/services';
import type {
  AttendanceRecord,
  CertificateRecord,
  EventRegistration,
  NssEvent,
  VolunteerNotification,
} from '../types/nss';
import { calculateProfileCompletion } from '../utils/validation';
import { validateVolunteerProfileUpdate } from '../utils/security';
import { downloadCertificatePdf } from '../utils/certificatePdf';
import { SafeImage } from '../components/SafeImage';

export const VolunteerPortalPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const {
    user,
    volunteerProfile,
    loading: authLoading,
    authError,
    sessionNotice,
    clearSessionNotice,
    signInWithGoogle,
    logout,
    refreshVolunteerProfile,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<
    'overview' | 'profile' | 'events' | 'attendance' | 'certificates' | 'notifications'
  >('overview');
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [notifications, setNotifications] = useState<VolunteerNotification[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Editable profile fields (permitted fields only)
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [semester, setSemester] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const loadPortal = async () => {
    if (!user) return;
    setLoadingData(true);
    setActionError(null);
    try {
      const [evts, portal] = await Promise.all([
        fetchPublishedEvents().catch(() => []),
        fetchVolunteerPortalData(user.uid),
      ]);
      setEvents(evts);
      setRegistrations(portal.registrations);
      setAttendance(portal.attendance);
      setCertificates(portal.certificates);
      setNotifications(portal.notifications);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (user) {
      void loadPortal();
    }
  }, [user?.uid]);

  useEffect(() => {
    if (volunteerProfile) {
      setMobile(volunteerProfile.mobile || '');
      setAddress(volunteerProfile.address || '');
      setSemester(volunteerProfile.semester || '');
      setPhotoUrl(volunteerProfile.photoUrl || '');
    }
  }, [volunteerProfile]);

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <div className="h-48 bg-[#F3F5F7] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="bg-[#F3F5F7] min-h-[70vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            {t.brand.shortTitle}
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold text-[#14213D]">
            {t.portal.signInPromptTitle}
          </h1>
          <p className="mt-3 text-sm text-[#6B7280] leading-relaxed">
            {user && !user.emailVerified
              ? `Please verify your email address (${user.email}) before accessing the Volunteer Portal.`
              : t.portal.signInPromptBody}
          </p>
          {sessionNotice && (
            <div className="mt-4 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-2.5 flex items-center justify-between gap-2 text-left">
              <span>{sessionNotice}</span>
              <button type="button" onClick={clearSessionNotice} className="underline shrink-0">
                {t.common.close}
              </button>
            </div>
          )}
          {authError && (
            <p className="mt-4 text-xs text-[#D71920] bg-red-50 border border-red-200 rounded-md p-2.5">
              {authError}
            </p>
          )}
          {user && !user.emailVerified ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-6 w-full py-3 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
            >
              {t.nav.signOut}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="mt-6 w-full py-3 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
            >
              {t.portal.signInWithGoogle}
            </button>
          )}
          <p className="mt-4 text-xs text-[#6B7280]">
            New student?{' '}
            <Link to="/register" className="font-semibold text-[#D71920] underline">
              {t.nav.joinNss}
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const totalHours = attendance
    .filter((a) => a.status === 'Present')
    .reduce((sum, a) => sum + Number(a.hoursCredited || 0), 0);

  const profileCompletion = volunteerProfile
    ? calculateProfileCompletion(volunteerProfile)
    : 35;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!volunteerProfile) return;
    setActionMsg(null);
    setActionError(null);
    const validationErrors = validateVolunteerProfileUpdate({
      mobile,
      address,
      semester,
      photoUrl,
    });
    setProfileErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSavingProfile(true);
    try {
      await updateOwnVolunteerProfile(volunteerProfile.id, {
        mobile: mobile.trim(),
        address: address.trim(),
        semester: semester.trim(),
        photoUrl: photoUrl.trim(),
        areasOfInterest: volunteerProfile.areasOfInterest || [],
      });
      await refreshVolunteerProfile();
      setActionMsg(t.portal.profileSaved);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.common.error);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEventRegister = async (evt: NssEvent) => {
    setActionMsg(null);
    setActionError(null);
    try {
      await registerForEvent({
        event: evt,
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Volunteer',
        volunteerProfile,
      });
      setActionMsg(t.events.registrationSuccess);
      await loadPortal();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.common.error);
    }
  };

  const handleEventCancel = async (evt: NssEvent) => {
    setActionMsg(null);
    setActionError(null);
    try {
      await cancelEventRegistration(evt.id, user.uid);
      setActionMsg(t.events.cancelSuccess);
      await loadPortal();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.common.error);
    }
  };

  return (
    <div className="bg-[#F3F5F7] min-h-[80vh]">
      {/* Header Banner */}
      <div className="bg-[#14213D] text-white border-b border-[#1E3158]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <SafeImage
              src={volunteerProfile?.photoUrl || user.photoURL || ''}
              alt={volunteerProfile?.fullName || user.displayName || 'Volunteer'}
              className="w-14 h-14 rounded-full object-cover border-2 border-white/20 bg-white"
            />
            <div>
              <p className="text-xs text-slate-300">{t.portal.welcomePrefix}</p>
              <h1 className="font-heading text-xl sm:text-2xl font-bold text-white">
                {volunteerProfile?.fullName || user.displayName || user.email}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-mono text-[#D4A017] font-semibold">
                  {volunteerProfile ? volunteerProfile.volunteerId : 'Account Pending Approval'}
                </span>
                {volunteerProfile && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{volunteerProfile.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{volunteerProfile.membershipStatus}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/25 text-xs font-semibold text-white rounded-md hover:bg-white/10 self-start sm:self-center"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {!volunteerProfile && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-5 text-sm text-amber-950">
            <h2 className="font-heading font-bold">{t.portal.pendingApprovalTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-amber-900">{t.portal.pendingApprovalBody}</p>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="mb-6 bg-red-50 border border-red-200 rounded-lg p-3.5 text-sm text-[#D71920] flex items-center justify-between"
          >
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} className="text-xs underline">
              {t.common.close}
            </button>
          </div>
        )}

        {actionMsg && (
          <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-sm text-emerald-900 flex items-center justify-between">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              {actionMsg}
            </span>
            <button type="button" onClick={() => setActionMsg(null)} className="text-xs underline">
              {t.common.close}
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 p-1.5 rounded-xl mb-8">
          {(
            [
              ['overview', t.portal.tabs.overview],
              ['profile', t.portal.tabs.profile],
              ['events', t.portal.tabs.events],
              ['attendance', t.portal.tabs.attendance],
              ['certificates', t.portal.tabs.certificates],
              ['notifications', t.portal.tabs.notifications],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === key
                  ? 'bg-[#14213D] text-white'
                  : 'text-[#6B7280] hover:text-[#14213D] hover:bg-[#F3F5F7]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loadingData ? (
          <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-[#6B7280]">{t.portal.profileCompletion}</p>
                    <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                      {profileCompletion}%
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-[#6B7280]">{t.portal.totalHours}</p>
                    <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                      {totalHours}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-[#6B7280]">{t.portal.eventsAttended}</p>
                    <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                      {attendance.filter((a) => a.status === 'Present').length}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-[#6B7280]">{t.portal.certificatesEarned}</p>
                    <p className="mt-2 font-heading text-3xl font-bold text-[#D71920] tabular-nums">
                      {certificates.filter((c) => c.status === 'Valid').length}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="font-heading text-base font-bold text-[#14213D] flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                      <span>{t.home.upcomingEvents}</span>
                    </h2>
                    <div className="mt-4 space-y-3">
                      {events.filter((e) => e.category !== 'Completed').slice(0, 4).length === 0 ? (
                        <p className="text-sm text-[#6B7280]">{t.home.noEventsYet}</p>
                      ) : (
                        events
                          .filter((e) => e.category !== 'Completed')
                          .slice(0, 4)
                          .map((evt) => (
                            <div key={evt.id} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                              <div>
                                <p className="text-xs text-[#6B7280] tabular-nums">{evt.date} · {evt.venue}</p>
                                <p className="font-heading text-sm font-semibold text-[#14213D]">
                                  {pickText(evt.title, evt.titleHi)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveTab('events')}
                                className="text-xs font-semibold text-[#D71920] hover:underline whitespace-nowrap"
                              >
                                {t.activities.viewDetails}
                              </button>
                            </div>
                          ))
                      )}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <h2 className="font-heading text-base font-bold text-[#14213D] flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                      <span>{t.portal.tabs.notifications}</span>
                    </h2>
                    <div className="mt-4 space-y-3">
                      {notifications.length === 0 ? (
                        <p className="text-sm text-[#6B7280]">{t.common.noData}</p>
                      ) : (
                        notifications.slice(0, 4).map((n) => (
                          <div key={n.id} className="p-3.5 border border-slate-200 rounded-lg">
                            <p className="font-heading text-sm font-semibold text-[#14213D]">
                              {pickText(n.title, n.titleHi)}
                            </p>
                            <p className="text-xs text-[#6B7280] mt-1">
                              {pickText(n.message, n.messageHi)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl">
                <h2 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                  <span>{t.portal.tabs.profile}</span>
                </h2>

                {!volunteerProfile ? (
                  <p className="mt-4 text-sm text-[#6B7280]">{t.portal.pendingApprovalBody}</p>
                ) : (
                  <>
                    <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F3F5F7] p-4 rounded-lg text-xs">
                      <div>
                        <dt className="text-[#6B7280]">{t.portal.volunteerIdLabel}</dt>
                        <dd className="font-mono font-bold text-[#14213D] mt-0.5">{volunteerProfile.volunteerId}</dd>
                      </div>
                      <div>
                        <dt className="text-[#6B7280]">{t.portal.membershipStatus}</dt>
                        <dd className="font-semibold text-[#14213D] mt-0.5">{volunteerProfile.membershipStatus}</dd>
                      </div>
                      <div>
                        <dt className="text-[#6B7280]">{t.register.studentRegNo}</dt>
                        <dd className="font-medium text-[#252525] mt-0.5 tabular-nums">{volunteerProfile.studentRegNo}</dd>
                      </div>
                      <div>
                        <dt className="text-[#6B7280]">{t.register.rollNo}</dt>
                        <dd className="font-medium text-[#252525] mt-0.5 tabular-nums">{volunteerProfile.rollNo}</dd>
                      </div>
                      <div>
                        <dt className="text-[#6B7280]">{t.register.department}</dt>
                        <dd className="font-medium text-[#252525] mt-0.5">{volunteerProfile.department}</dd>
                      </div>
                      <div>
                        <dt className="text-[#6B7280]">{t.register.academicBatch}</dt>
                        <dd className="font-medium text-[#252525] mt-0.5 tabular-nums">{volunteerProfile.batch}</dd>
                      </div>
                    </dl>

                    <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
                      <h3 className="font-heading text-sm font-semibold text-[#14213D]">
                        {t.portal.editProfileTitle}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="prof-mobile" className="block text-xs font-semibold text-[#14213D] mb-1">
                            {t.register.mobile}
                          </label>
                          <input
                            id="prof-mobile"
                            type="tel"
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm tabular-nums"
                          />
                          {profileErrors.mobile && (
                            <p className="mt-1 text-xs text-[#D71920]">{profileErrors.mobile}</p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="prof-sem" className="block text-xs font-semibold text-[#14213D] mb-1">
                            {t.register.semester}
                          </label>
                          <input
                            id="prof-sem"
                            type="text"
                            value={semester}
                            onChange={(e) => setSemester(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
                          />
                          {profileErrors.semester && (
                            <p className="mt-1 text-xs text-[#D71920]">{profileErrors.semester}</p>
                          )}
                        </div>
                      </div>
                      <div>
                        <label htmlFor="prof-address" className="block text-xs font-semibold text-[#14213D] mb-1">
                          {t.register.address}
                        </label>
                        <input
                          id="prof-address"
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
                        />
                        {profileErrors.address && (
                          <p className="mt-1 text-xs text-[#D71920]">{profileErrors.address}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="prof-photo" className="block text-xs font-semibold text-[#14213D] mb-1">
                          {t.register.profilePictureUrl}
                        </label>
                        <input
                          id="prof-photo"
                          type="url"
                          value={photoUrl}
                          onChange={(e) => setPhotoUrl(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
                        />
                        {profileErrors.photoUrl && (
                          <p className="mt-1 text-xs text-[#D71920]">{profileErrors.photoUrl}</p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="px-5 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] disabled:opacity-50"
                      >
                        {savingProfile ? t.common.loading : t.portal.saveProfile}
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}

            {activeTab === 'events' && (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-heading text-lg font-bold text-[#14213D] mb-4">
                    {t.events.pageTitle}
                  </h2>
                  {events.length === 0 ? (
                    <p className="text-sm text-[#6B7280]">{t.events.emptyState}</p>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {events.map((evt) => {
                        const existingReg = registrations.find((r) => r.eventId === evt.id);
                        const isReg = existingReg?.status === 'Registered';
                        return (
                          <div key={evt.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <p className="text-xs text-[#6B7280] tabular-nums">
                                {evt.category} · {evt.date} · {evt.venue}
                              </p>
                              <p className="font-heading text-base font-semibold text-[#14213D]">
                                {pickText(evt.title, evt.titleHi)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              {isReg ? (
                                <>
                                  <span className="text-xs font-semibold text-emerald-700">
                                    {t.events.registered}
                                  </span>
                                  {evt.category !== 'Completed' && (
                                    <button
                                      type="button"
                                      onClick={() => void handleEventCancel(evt)}
                                      className="px-3 py-1.5 border border-slate-200 text-xs font-semibold rounded-md hover:bg-[#F3F5F7]"
                                    >
                                      {t.events.cancelRegistration}
                                    </button>
                                  )}
                                </>
                              ) : evt.registrationStatus === 'Open' && evt.category !== 'Completed' ? (
                                <button
                                  type="button"
                                  onClick={() => void handleEventRegister(evt)}
                                  className="px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218]"
                                >
                                  {t.events.registerNow}
                                </button>
                              ) : (
                                <span className="text-xs text-[#6B7280]">{t.events.registrationClosed}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'attendance' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-heading text-lg font-bold text-[#14213D] mb-4 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                  <span>{t.portal.tabs.attendance}</span>
                </h2>
                {attendance.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">{t.common.noData}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs text-[#6B7280]">
                        <tr>
                          <th className="py-3 pr-4">Event</th>
                          <th className="py-3 pr-4">{t.common.date}</th>
                          <th className="py-3 pr-4">{t.common.status}</th>
                          <th className="py-3 text-right">Service Hours</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendance.map((rec) => (
                          <tr key={rec.id}>
                            <td className="py-3 pr-4 font-medium text-[#14213D]">{rec.eventTitle}</td>
                            <td className="py-3 pr-4 tabular-nums text-[#6B7280]">{rec.eventDate}</td>
                            <td className="py-3 pr-4 font-semibold text-[#252525]">{rec.status}</td>
                            <td className="py-3 text-right tabular-nums font-semibold text-[#14213D]">
                              {rec.hoursCredited} hrs
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'certificates' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-heading text-lg font-bold text-[#14213D] mb-4 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D4A017]" aria-hidden="true" />
                  <span>{t.portal.tabs.certificates}</span>
                </h2>
                {certificates.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">{t.common.noData}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {certificates.map((cert) => (
                      <div key={cert.id} className="border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-[#14213D]">
                              {cert.certificateId}
                            </span>
                            <span
                              className={`font-semibold ${
                                cert.status === 'Valid' ? 'text-emerald-700' : 'text-[#D71920]'
                              }`}
                            >
                              {cert.status}
                            </span>
                          </div>
                          <h3 className="mt-2 font-heading text-base font-bold text-[#14213D]">
                            {cert.certificateType}
                          </h3>
                          <p className="text-xs text-[#6B7280] mt-1">
                            {cert.eventName} · Issued {cert.issueDate}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void downloadCertificatePdf(cert)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158]"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.portal.downloadCertificate}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-heading text-lg font-bold text-[#14213D] mb-4">
                  {t.portal.tabs.notifications}
                </h2>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">{t.common.noData}</p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-4 border border-slate-200 rounded-lg flex items-start justify-between gap-4">
                        <div>
                          <p className="font-heading text-sm font-semibold text-[#14213D]">
                            {pickText(n.title, n.titleHi)}
                          </p>
                          <p className="text-sm text-[#6B7280] mt-1">
                            {pickText(n.message, n.messageHi)}
                          </p>
                        </div>
                        {!n.read && n.recipientUid === user.uid && (
                          <button
                            type="button"
                            onClick={() => {
                              void markNotificationRead(n.id)
                                .then(loadPortal)
                                .catch((err) => {
                                  setActionError(err instanceof Error ? err.message : t.common.error);
                                });
                            }}
                            className="text-xs font-semibold text-[#D71920] hover:underline whitespace-nowrap"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
