import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Hourglass,
  Info,
  Loader2,
  Mail,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import { useMyHoursModal } from '../context/MyHoursModalContext';
import {
  DEFAULT_SETTINGS,
  fetchPublicVolunteerHoursById,
  fetchServiceHoursRules,
} from '../firebase/services';
import {
  computeConfiguredTargetProgress,
  convertPublicLedgerToDashboard,
  DEFAULT_SERVICE_HOURS_RULES,
} from '../utils/hours';
import { downloadHoursStatementPdf } from '../utils/hoursPdf';
import { isValidVolunteerLookupId, normalizeVolunteerIdInput } from '../utils/validation';
import type {
  HourVerificationStatus,
  PublicVolunteerHoursLedger,
  ServiceHoursRulesConfig,
  SiteSettings,
  VolunteerProfile,
} from '../types/nss';

interface MyHoursPageProps {
  settings?: SiteSettings;
}

export const MyHoursPage: React.FC<MyHoursPageProps> = ({ settings = DEFAULT_SETTINGS }) => {
  const { t, pickText } = useI18n();
  const { user, isStaff, loading: authLoading } = useAuth();
  const { openModal } = useMyHoursModal();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const vidParam = normalizeVolunteerIdInput(searchParams.get('vid') || '');
  const stateLedger = (location.state as { ledger?: PublicVolunteerHoursLedger } | null)?.ledger;

  const [rules, setRules] = useState<ServiceHoursRulesConfig>(DEFAULT_SERVICE_HOURS_RULES);
  const [ledger, setLedger] = useState<PublicVolunteerHoursLedger | null>(() =>
    stateLedger && normalizeVolunteerIdInput(stateLedger.volunteerId) === vidParam ? stateLedger : null
  );
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Dashboard Filters
  const [yearFilter, setYearFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HourVerificationStatus>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchServiceHoursRules()
      .then((loaded) => {
        if (!cancelled) setRules(loaded);
      })
      .catch(() => {
        // Fallback to defaults if rules doc is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!vidParam) {
      setLedger(null);
      setLookupError('');
      setLoadingLedger(false);
      return;
    }

    if (stateLedger && normalizeVolunteerIdInput(stateLedger.volunteerId) === vidParam) {
      setLedger(stateLedger);
      setLookupError('');
      setLoadingLedger(false);
      return;
    }

    if (!isValidVolunteerLookupId(vidParam)) {
      setLedger(null);
      setLookupError(t.myHours.invalidIdError);
      setLoadingLedger(false);
      return;
    }

    let cancelled = false;
    setLoadingLedger(true);
    setLookupError('');
    fetchPublicVolunteerHoursById(vidParam)
      .then((found) => {
        if (cancelled) return;
        if (!found) {
          setLedger(null);
          setLookupError(t.myHours.notFoundError);
        } else {
          setLedger(found);
          setLookupError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLedger(null);
          setLookupError(err instanceof Error ? err.message : t.common.error);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLedger(false);
      });

    return () => {
      cancelled = true;
    };
  }, [vidParam, stateLedger, t.myHours.invalidIdError, t.myHours.notFoundError, t.common.error]);

  // Reset filters whenever active volunteer changes
  useEffect(() => {
    setYearFilter('All');
    setCategoryFilter('All');
    setStatusFilter('All');
    setDateFrom('');
    setDateTo('');
  }, [ledger?.volunteerId]);

  const dashboard = useMemo(() => {
    if (!ledger) return null;
    return convertPublicLedgerToDashboard(ledger, rules, {
      year: yearFilter,
      category: categoryFilter,
      verificationStatus: statusFilter,
      dateFrom,
      dateTo,
    });
  }, [ledger, rules, yearFilter, categoryFilter, statusFilter, dateFrom, dateTo]);

  const targetProgress = useMemo(() => {
    if (!dashboard) return null;
    return computeConfiguredTargetProgress(dashboard.totalHours, rules);
  }, [dashboard, rules]);

  const configuredMilestones = (rules.milestones || []).filter(
    (m) => Number(m.targetHours) > 0 && m.label.trim().length > 0
  );
  const hasConfiguredTarget =
    Boolean(rules.officialTargetHours && rules.officialTargetHours > 0) ||
    configuredMilestones.length > 0;

  const handleDownloadStatement = async () => {
    if (!ledger || !dashboard || !targetProgress) return;
    setDownloadingPdf(true);
    try {
      const pdfVolunteerAdapter: VolunteerProfile = {
        id: ledger.volunteerId,
        volunteerId: ledger.volunteerId,
        fullName: ledger.fullName,
        studentRegNo: '',
        rollNo: '',
        department: ledger.department,
        batch: ledger.batch,
        semester: ledger.semester,
        email: '',
        mobile: '',
        membershipStatus: ledger.membershipStatus,
        joinedDate: '',
        adjustmentHours: ledger.adjustmentHours,
      };
      await downloadHoursStatementPdf({
        volunteer: pdfVolunteerAdapter,
        dashboard,
        targetProgress,
        nssLogoUrl: settings.officialLogoUrl,
        collegeLogoUrl: settings.collegeSealUrl,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="bg-[#F3F5F7] min-h-[78vh]">
      {/* Page Hero Banner */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#14213D]/5 text-[#14213D] text-xs font-semibold tracking-wide">
            <Clock className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
            <span>{settings.officialLogoUrl ? t.brand.shortTitle : 'NSS GEC Godda'}</span>
          </div>
          <h1 className="mt-3 font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.myHours.pageTitle}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#6B7280] max-w-2xl mx-auto">
            {t.myHours.pageSubtitle}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openModal(vidParam)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D71920] hover:bg-[#B51218] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{ledger ? t.myHours.checkAnotherId : t.myHours.enterIdTrigger}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {!authLoading && user && user.emailVerified && isStaff && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#14213D] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-lg font-bold text-[#14213D]">
                  {t.myHours.staffNoticeTitle}
                </h2>
                <p className="mt-1 text-sm text-[#4B5563] leading-relaxed">
                  {t.myHours.staffNoticeBody}
                </p>
              </div>
            </div>
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#D71920] transition-colors shrink-0"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.myHours.openAdminConsole}</span>
            </Link>
          </div>
        )}

        {/* Loading State */}
        {loadingLedger && (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <Loader2 className="w-7 h-7 text-[#14213D] animate-spin mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[#4B5563]">{t.myHours.checking}</p>
          </div>
        )}

        {/* Lookup Error State */}
        {!loadingLedger && lookupError && (
          <div className="bg-white border border-red-200 rounded-xl p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-heading text-base font-bold text-[#14213D]">
                  {vidParam || 'NSS Volunteer ID'}
                </p>
                <p className="mt-1 text-sm text-[#D71920]">{lookupError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModal(vidParam)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#14213D] text-white text-xs font-semibold rounded-lg hover:bg-[#D71920] transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.myHours.checkAnotherId}</span>
            </button>
          </div>
        )}

        {/* Active Volunteer Service Hours Dashboard (Non-PII) */}
        {!loadingLedger && ledger && dashboard && (
          <div className="space-y-6">
            {/* Volunteer Identity Header & Statement Action */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5 border-b border-slate-100">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#14213D] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-6 h-6 text-[#D4A017]" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#14213D]">
                        {ledger.fullName}
                      </h2>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                          ledger.membershipStatus === 'Active'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-[#4B5563] border-slate-200'
                        }`}
                      >
                        {ledger.membershipStatus}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs sm:text-sm font-semibold text-[#D71920]">
                      {t.myHours.volunteerIdLabel}: {ledger.volunteerId}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openModal()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-[#14213D] text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.myHours.checkAnotherId}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadStatement()}
                    disabled={downloadingPdf}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] hover:bg-[#D71920] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.myHours.downloadPdf}</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-[#6B7280] block">{t.myHours.departmentLabel}</span>
                  <span className="mt-0.5 font-semibold text-[#14213D] block">{ledger.department}</span>
                </div>
                <div>
                  <span className="text-[#6B7280] block">{t.myHours.batchSemesterLabel}</span>
                  <span className="mt-0.5 font-semibold text-[#14213D] block">
                    {[ledger.batch, ledger.semester]
                      .filter((part) => part && part !== '—')
                      .join(' · ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280] block">{t.myHours.lastUpdatedLabel}</span>
                  <span className="mt-0.5 font-semibold text-[#14213D] tabular-nums block">
                    {(dashboard.lastUpdatedIso || ledger.lastUpdatedIso || '').slice(0, 10) || '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 KPI Cards (Strictly separating Pending from Approved) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#14213D] text-white rounded-xl p-5 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  {t.myHours.summaryApproved}
                </p>
                <p className="mt-2 font-heading text-3xl font-bold tabular-nums">
                  {dashboard.totalHours} <span className="text-sm font-medium text-slate-300">hrs</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-300">
                  {t.myHours.eventsParticipated}: {dashboard.eventsAttended}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  {t.myHours.summaryEventHours}
                </p>
                <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                  {dashboard.attendanceHours} <span className="text-sm font-medium text-[#6B7280]">hrs</span>
                </p>
                <p className="mt-1 text-[11px] text-emerald-700 inline-flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>{dashboard.eventsAttended} verified event(s)</span>
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  {t.myHours.summaryAdjustments}
                </p>
                <p className="mt-2 font-heading text-3xl font-bold text-[#14213D] tabular-nums">
                  {dashboard.adjustmentHours} <span className="text-sm font-medium text-[#6B7280]">hrs</span>
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">Special camp & officer credits</p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                  {t.myHours.summaryPending}
                </p>
                <p className="mt-2 font-heading text-3xl font-bold text-amber-950 tabular-nums">
                  {dashboard.pendingHours} <span className="text-sm font-medium text-amber-800">hrs</span>
                </p>
                <p className="mt-1 text-[11px] text-amber-900 inline-flex items-center gap-1 font-medium">
                  <Hourglass className="w-3 h-3" aria-hidden="true" />
                  <span>{dashboard.pendingCount} pending entry(ies)</span>
                </p>
              </div>
            </div>

            {dashboard.pendingCount > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex items-start gap-2">
                <Hourglass className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.myHours.pendingNote}</span>
              </div>
            )}

            {/* Configured Target & Milestones (only shown if explicitly configured by Super Admin) */}
            {targetProgress && targetProgress.configured && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                  <h3 className="font-heading text-base font-bold text-[#14213D]">
                    {t.myHours.targetConfiguredTitle}
                  </h3>
                </div>

                {targetProgress.targetHours && targetProgress.percent !== null && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#14213D]">
                        {pickText(targetProgress.targetLabel, targetProgress.targetLabelHi)}
                      </span>
                      <span className="font-bold text-[#14213D] tabular-nums">
                        {targetProgress.totalHours} / {targetProgress.targetHours} hrs ({targetProgress.percent}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#14213D] rounded-full transition-all duration-300"
                        style={{ width: `${targetProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {targetProgress.milestonesStatus.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                    {targetProgress.milestonesStatus.map((ms) => (
                      <div
                        key={ms.id}
                        className={`p-3.5 rounded-lg border text-xs ${
                          ms.completed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-[#F8FAFC] border-slate-200 text-[#14213D]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span>{pickText(ms.label, ms.labelHi)}</span>
                          <span className="tabular-nums">{ms.targetHours} hrs</span>
                        </div>
                        <p className="mt-1 text-[11px] opacity-80 tabular-nums">
                          {ms.completed
                            ? 'Completed'
                            : `${ms.remainingHours} hrs remaining (${ms.percent}%)`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Yearly & Monthly Breakdowns */}
            {(dashboard.yearlyBreakdown.length > 0 || dashboard.monthlyBreakdown.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="font-heading text-sm font-bold text-[#14213D]">
                    {t.myHours.yearlyBreakdown}
                  </h3>
                  <div className="space-y-2">
                    {dashboard.yearlyBreakdown.map((yb) => (
                      <div
                        key={yb.key}
                        className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#F8FAFC] border border-slate-100"
                      >
                        <span className="font-semibold text-[#14213D]">{yb.label}</span>
                        <span className="tabular-nums font-bold text-[#14213D]">
                          {yb.hours} hrs{' '}
                          <span className="font-normal text-[#6B7280]">({yb.eventsCount} events)</span>
                          {yb.pendingHours > 0 && (
                            <span className="ml-1.5 text-amber-800">+{yb.pendingHours}h pending</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="font-heading text-sm font-bold text-[#14213D]">
                    {t.myHours.monthlyBreakdown}
                  </h3>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {dashboard.monthlyBreakdown.map((mb) => (
                      <div
                        key={mb.key}
                        className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#F8FAFC] border border-slate-100"
                      >
                        <span className="font-semibold text-[#14213D]">{mb.label}</span>
                        <span className="tabular-nums font-bold text-[#14213D]">
                          {mb.hours} hrs{' '}
                          <span className="font-normal text-[#6B7280]">({mb.eventsCount} events)</span>
                          {mb.pendingHours > 0 && (
                            <span className="ml-1.5 text-amber-800">+{mb.pendingHours}h pending</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Filters + Activity History Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="p-5 border-b border-slate-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-heading text-base font-bold text-[#14213D]">
                    {t.myHours.historyTitle} ({dashboard.filteredRecords.length})
                  </h3>
                  {(yearFilter !== 'All' ||
                    categoryFilter !== 'All' ||
                    statusFilter !== 'All' ||
                    dateFrom ||
                    dateTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setYearFilter('All');
                        setCategoryFilter('All');
                        setStatusFilter('All');
                        setDateFrom('');
                        setDateTo('');
                      }}
                      className="text-xs font-semibold text-[#D71920] hover:underline cursor-pointer"
                    >
                      {t.myHours.resetFilters}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    aria-label="Filter by year"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="All">{t.myHours.filterAllYears}</option>
                    {dashboard.yearsAvailable.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="All">{t.myHours.filterAllCategories}</option>
                    {dashboard.categoriesAvailable.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'All' | HourVerificationStatus)
                    }
                    aria-label="Filter by verification status"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="All">{t.myHours.filterAllStatuses}</option>
                    <option value="Approved">Approved</option>
                    <option value="Pending">Pending</option>
                    <option value="Rejected">Rejected</option>
                  </select>

                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="From date"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  />

                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="To date"
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">{t.common.date}</th>
                      <th className="px-4 py-3">Activity / Event</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">{t.common.status}</th>
                      <th className="px-4 py-3 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dashboard.filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#6B7280]">
                          {t.myHours.noRecordsInFilter}
                        </td>
                      </tr>
                    ) : (
                      dashboard.filteredRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280] whitespace-nowrap">
                            {rec.eventDate || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#14213D]">
                            {rec.eventTitle}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B7280]">
                            {rec.resolvedCategory}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#252525]">
                            {rec.status}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                rec.resolvedVerificationStatus === 'Approved'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : rec.resolvedVerificationStatus === 'Rejected'
                                    ? 'bg-red-50 text-[#D71920] border-red-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {rec.resolvedVerificationStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-bold tabular-nums text-[#14213D] whitespace-nowrap">
                            {rec.resolvedVerificationStatus === 'Approved'
                              ? `${rec.effectiveApprovedHours} hrs`
                              : rec.resolvedVerificationStatus === 'Pending'
                                ? `${rec.effectivePendingHours} hrs (Pending)`
                                : '0 hrs'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Default Info + Quick Actions Card when no Volunteer ID is loaded */}
        {!loadingLedger && !ledger && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex items-start gap-3 pb-5 border-b border-slate-100">
              <div className="w-10 h-10 rounded-lg bg-[#14213D] text-white flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-xl font-bold text-[#14213D]">
                  {t.myHours.officeRecordsTitle}
                </h2>
                <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
                  {t.myHours.officeRecordsBody}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                to="/certificate-verify"
                className="group p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 hover:border-[#14213D]/30 hover:bg-white transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <FileCheck2 className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
                  <h3 className="mt-3 font-heading text-base font-bold text-[#14213D] group-hover:text-[#D71920] transition-colors">
                    {t.nav.verifyCertificate}
                  </h3>
                  <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                    {t.myHours.verifyCardDesc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                  <span>{t.verify.verifyButton}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/contact"
                className="group p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 hover:border-[#14213D]/30 hover:bg-white transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <Mail className="w-5 h-5 text-[#14213D]" aria-hidden="true" />
                  <h3 className="mt-3 font-heading text-base font-bold text-[#14213D] group-hover:text-[#D71920] transition-colors">
                    {t.nav.contact}
                  </h3>
                  <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                    {t.myHours.contactCardDesc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                  <span>{t.faqs.contactSupport}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/events"
                className="group p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 hover:border-[#14213D]/30 hover:bg-white transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <Calendar className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
                  <h3 className="mt-3 font-heading text-base font-bold text-[#14213D] group-hover:text-[#D71920] transition-colors">
                    {t.nav.events}
                  </h3>
                  <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                    {t.myHours.eventsCardDesc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                  <span>{t.home.viewAllEvents}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            </div>

            {hasConfiguredTarget && (
              <div className="pt-5 border-t border-slate-100 space-y-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#14213D]">
                    {t.myHours.targetConfiguredTitle}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {rules.officialTargetHours && rules.officialTargetHours > 0 && (
                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200">
                      <p className="text-xs font-semibold text-[#14213D]">
                        {pickText(rules.officialTargetLabel || 'NSS Unit Service Target', rules.officialTargetLabelHi)}
                      </p>
                      <p className="mt-1 font-heading text-xl font-bold text-[#D71920] tabular-nums">
                        {rules.officialTargetHours} hrs
                      </p>
                    </div>
                  )}
                  {configuredMilestones.map((ms) => (
                    <div key={ms.id} className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200">
                      <p className="text-xs font-semibold text-[#14213D]">
                        {pickText(ms.label, ms.labelHi)}
                      </p>
                      <p className="mt-1 font-heading text-xl font-bold text-[#14213D] tabular-nums">
                        {ms.targetHours} hrs
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-start gap-2 text-xs text-[#6B7280]">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.myHours.privacyNote}</span>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
