import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Users, Calendar, Award, FileText, Mail, CheckCircle2 } from 'lucide-react';
import type {
  AttendanceRecord,
  CertificateRecord,
  ContactMessage,
  NssActivity,
  NssEvent,
  ServiceHoursRulesConfig,
  VolunteerProfile,
} from '../../types/nss';
import {
  DEFAULT_SERVICE_HOURS_RULES,
  isRecordEligibleForHours,
  resolveAttendanceVerificationStatus,
} from '../../utils/hours';

export type AdminTabKey =
  | 'overview'
  | 'analytics'
  | 'activities'
  | 'events'
  | 'attendance'
  | 'serviceHours'
  | 'volunteers'
  | 'certificates'
  | 'gallery'
  | 'notices'
  | 'blog'
  | 'faqs'
  | 'achievements'
  | 'merchandise'
  | 'team'
  | 'content'
  | 'communications'
  | 'roles';

interface OverviewAnalyticsProps {
  mode: 'overview' | 'analytics';
  volunteers: VolunteerProfile[];
  activities: NssActivity[];
  events: NssEvent[];
  attendance: AttendanceRecord[];
  certificates: CertificateRecord[];
  messages: ContactMessage[];
  serviceHoursRules?: ServiceHoursRulesConfig;
  onNavigateTab: (tab: AdminTabKey) => void;
}

export const AdminOverviewAnalytics: React.FC<OverviewAnalyticsProps> = ({
  mode,
  volunteers,
  activities,
  events,
  attendance,
  certificates,
  messages,
  serviceHoursRules = DEFAULT_SERVICE_HOURS_RULES,
  onNavigateTab,
}) => {
  const activeVolunteers = volunteers.filter((v) => v.membershipStatus === 'Active').length;
  const upcomingEvents = events.filter((e) => e.category === 'Upcoming' || e.category === 'Ongoing').length;
  const completedEvents = events.filter((e) => e.category === 'Completed').length;
  const validCertificates = certificates.filter((c) => c.status === 'Valid').length;
  const unreadMessages = messages.filter((m) => m.status === 'Unread').length;

  const approvedEligibleAttendance = attendance.filter(
    (a) =>
      resolveAttendanceVerificationStatus(a) === 'Approved' &&
      isRecordEligibleForHours(a, serviceHoursRules)
  );
  const pendingHoursCount = attendance.filter(
    (a) =>
      resolveAttendanceVerificationStatus(a) === 'Pending' &&
      isRecordEligibleForHours(a, serviceHoursRules)
  ).length;
  const adjustmentTotal = volunteers.reduce(
    (acc, v) => acc + Math.max(0, Number(v.adjustmentHours || 0)),
    0
  );
  const totalCreditedHours =
    Math.round(
      (approvedEligibleAttendance.reduce((acc, a) => acc + Number(a.hoursCredited || 0), 0) +
        adjustmentTotal) *
        100
    ) / 100;

  const deptDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of volunteers) {
      const dept = v.department || 'Other';
      counts[dept] = (counts[dept] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [volunteers]);

  const hoursByEvent = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const rec of approvedEligibleAttendance) {
      const label = rec.eventTitle || rec.eventId;
      totals[label] = (totals[label] || 0) + Number(rec.hoursCredited || 0);
    }
    return Object.entries(totals)
      .map(([event, hours]) => ({
        event: event.length > 22 ? `${event.slice(0, 20)}...` : event,
        hours,
      }))
      .slice(0, 8);
  }, [approvedEligibleAttendance]);

  if (mode === 'overview') {
    const metrics = [
      {
        label: 'Total Volunteers',
        value: volunteers.length,
        sub: `${activeVolunteers} Active`,
        icon: Users,
        tab: 'volunteers' as AdminTabKey,
      },
      {
        label: 'Total Activities',
        value: activities.length,
        sub: `${activities.filter((a) => a.publishStatus === 'Published').length} Published`,
        icon: FileText,
        tab: 'activities' as AdminTabKey,
      },
      {
        label: 'Events Scheduled',
        value: upcomingEvents,
        sub: `${completedEvents} Completed`,
        icon: Calendar,
        tab: 'events' as AdminTabKey,
      },
      {
        label: 'Certificates Issued',
        value: validCertificates,
        sub: `${certificates.length - validCertificates} Revoked`,
        icon: Award,
        tab: 'certificates' as AdminTabKey,
      },
      {
        label: 'Verified Service Hours',
        value: totalCreditedHours,
        sub:
          pendingHoursCount > 0
            ? `${pendingHoursCount} Pending Verification`
            : `${approvedEligibleAttendance.length} Approved Marks`,
        icon: CheckCircle2,
        tab: 'serviceHours' as AdminTabKey,
      },
      {
        label: 'Unread Inquiries',
        value: unreadMessages,
        sub: `${messages.length} Total`,
        icon: Mail,
        tab: 'communications' as AdminTabKey,
      },
    ];

    const recentEvents = [...events]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 6);

    const recentActivities = [...activities]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 6);

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {metrics.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.label}
                type="button"
                onClick={() => onNavigateTab(m.tab)}
                className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#14213D] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    {m.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                </div>
                <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                  {m.value}
                </p>
                <p className="mt-1 text-xs text-[#6B7280]">{m.sub}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Recent & Upcoming Events
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('events')}
                className="text-xs font-semibold text-[#D71920] hover:underline"
              >
                Manage All
              </button>
            </div>
            {recentEvents.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No unit events created yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentEvents.map((evt) => (
                  <div key={evt.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#14213D] truncate">{evt.title}</p>
                      <p className="text-xs text-[#6B7280] truncate">
                        {evt.category} · {evt.date} · {evt.venue}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#14213D] shrink-0">
                      {evt.registrationStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading text-base font-semibold text-[#14213D]">
                Recent Activity Reports
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('activities')}
                className="text-xs font-semibold text-[#D71920] hover:underline"
              >
                Manage All
              </button>
            </div>
            {recentActivities.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No activities logged yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivities.map((act) => (
                  <div key={act.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#14213D] truncate">{act.title}</p>
                      <p className="text-xs text-[#6B7280] truncate">
                        {act.category} · {act.date}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#6B7280] shrink-0">
                      {act.publishStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading text-base font-semibold text-[#14213D] mb-4">
            Volunteers by Department
          </h3>
          {deptDistribution.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-12 text-center">
              Department breakdown will appear once volunteers are approved.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptDistribution} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#252525' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#252525' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#14213D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading text-base font-semibold text-[#14213D] mb-4">
            Verified Service Hours by Event
          </h3>
          {hoursByEvent.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-12 text-center">
              Attendance hours chart will populate once attendance is marked in the Attendance module.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hoursByEvent} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="event" tick={{ fontSize: 11, fill: '#252525' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#252525' }} />
                  <Tooltip />
                  <Bar dataKey="hours" fill="#D71920" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
