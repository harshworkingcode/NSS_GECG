import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar as CalendarIcon, Clock, List, MapPin, Users, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../firebase/AuthContext';
import {
  cancelEventRegistration,
  fetchPublishedEvents,
  fetchVolunteerPortalData,
  registerForEvent,
} from '../firebase/services';
import type { EventRegistration, NssEvent } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState, PaginationBar } from '../components/PageFeedback';
import { paginateList, resolveAdaptivePageSize, type NetworkConnectionLike } from '../utils/performance';

export const EventsPage: React.FC = () => {
  const { t, pickText } = useI18n();
  const { user, volunteerProfile, signInWithGoogle } = useAuth();
  const pageStep = useMemo(() => {
    const conn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { connection?: NetworkConnectionLike }).connection
        : undefined;
    return resolveAdaptivePageSize(6, conn);
  }, []);

  const [events, setEvents] = useState<NssEvent[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<EventRegistration[]>([]);
  const [tab, setTab] = useState<'ALL' | 'Upcoming' | 'Ongoing' | 'Completed'>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedEvent, setSelectedEvent] = useState<NssEvent | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(pageStep);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [searchParams] = useSearchParams();
  const targetEventId = searchParams.get('id');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const evtList = await fetchPublishedEvents();
      setEvents(evtList);
      if (targetEventId) {
        const matched = evtList.find((e) => e.id === targetEventId);
        if (matched) setSelectedEvent(matched);
      }
      if (user) {
        const portal = await fetchVolunteerPortalData(user.uid);
        setMyRegistrations(portal.registrations);
      } else {
        setMyRegistrations([]);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user, targetEventId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEvent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const regByEventId = useMemo(() => {
    const map: Record<string, EventRegistration> = {};
    for (const r of myRegistrations) {
      map[r.eventId] = r;
    }
    return map;
  }, [myRegistrations]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return events;
    return events.filter((e) => e.category === tab);
  }, [events, tab]);

  const pagination = useMemo(() => paginateList(filtered, visibleCount), [filtered, visibleCount]);

  const groupedByMonth = useMemo(() => {
    const groups: Record<string, NssEvent[]> = {};
    for (const evt of filtered) {
      const monthKey = evt.date ? evt.date.slice(0, 7) : 'Unscheduled';
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(evt);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleRegister = async (evt: NssEvent) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    setFeedback(null);
    setBusyId(evt.id);
    try {
      await registerForEvent({
        event: evt,
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Volunteer',
        volunteerProfile,
      });
      setFeedback({ type: 'ok', text: t.events.registrationSuccess });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.common.error,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (evt: NssEvent) => {
    if (!user) return;
    setFeedback(null);
    setBusyId(evt.id);
    try {
      await cancelEventRegistration(evt.id, user.uid);
      setFeedback({ type: 'ok', text: t.events.cancelSuccess });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.common.error,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
            {t.events.pageTitle}
          </h1>
          <p className="mt-2 text-base text-[#6B7280] max-w-2xl">{t.events.pageSubtitle}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {feedback && (
          <div
            role="status"
            className={`mb-6 p-4 rounded-lg border text-sm font-medium flex items-center justify-between ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline ml-4"
            >
              {t.common.close}
            </button>
          </div>
        )}

        {/* Controls Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex flex-wrap gap-1.5 bg-[#F3F5F7] p-1 rounded-lg self-start" role="group" aria-label="Event category filter">
            {(['ALL', 'Upcoming', 'Ongoing', 'Completed'] as const).map((item) => {
              const label =
                item === 'ALL'
                  ? t.events.allEvents
                  : item === 'Upcoming'
                  ? t.events.upcoming
                  : item === 'Ongoing'
                  ? t.events.ongoing
                  : t.events.completed;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={tab === item}
                  onClick={() => {
                    setTab(item);
                    setVisibleCount(pageStep);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    tab === item
                      ? 'bg-white text-[#14213D] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#14213D]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 bg-[#F3F5F7] p-1 rounded-lg self-start" role="group" aria-label="Event view mode">
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.events.listView}</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'calendar' ? 'bg-white text-[#14213D] shadow-xs' : 'text-[#4B5563] hover:text-[#14213D]'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.events.calendarView}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div key={n} className="h-64 bg-[#F3F5F7] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10">
            <DataErrorState onRetry={() => void loadData()} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 bg-[#F3F5F7] border border-slate-200 rounded-xl p-10 text-center text-sm text-[#6B7280]">
            {t.events.emptyState}
          </div>
        ) : viewMode === 'calendar' ? (
          <div className="mt-8 space-y-8">
            {groupedByMonth.map(([monthKey, monthEvents]) => (
              <div key={monthKey} className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-[#14213D] text-white px-5 py-3 font-heading text-sm font-semibold tabular-nums">
                  {monthKey}
                </div>
                <div className="divide-y divide-slate-200">
                  {monthEvents.map((evt) => (
                    <div key={evt.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="px-3 py-2 bg-[#F3F5F7] border border-slate-200 rounded-md text-center min-w-[76px]">
                          <span className="block text-xs font-bold text-[#D71920] tabular-nums">
                            {evt.date}
                          </span>
                          <span className="block text-[11px] text-[#6B7280] tabular-nums mt-0.5">
                            {evt.startTime}
                          </span>
                        </div>
                        <div>
                          <p className="text-xs text-[#6B7280]">
                            {evt.category} · {evt.registrationStatus}
                          </p>
                          <h2 className="font-heading text-base font-semibold text-[#14213D] mt-0.5">
                            {pickText(evt.title, evt.titleHi)}
                          </h2>
                          <p className="text-xs text-[#6B7280] mt-1">{evt.venue}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(evt)}
                        className="px-4 py-2 border border-slate-200 text-xs font-semibold text-[#14213D] rounded-md hover:bg-[#F3F5F7] whitespace-nowrap self-start sm:self-center"
                      >
                        {t.activities.viewDetails}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
              {pagination.visibleItems.map((evt) => {
                const myReg = regByEventId[evt.id];
                const isRegistered = myReg?.status === 'Registered';
                const isOpen = evt.registrationStatus === 'Open' && evt.category !== 'Completed';

                return (
                  <article
                    key={evt.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                  >
                    {evt.coverImage && (
                      <div className="h-44 overflow-hidden bg-[#F3F5F7]">
                        <SafeImage
                          src={evt.coverImage}
                          alt={pickText(evt.title, evt.titleHi)}
                          className="w-full h-full object-cover"
                          sizes="(max-width: 1024px) 100vw, 50vw"
                        />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                        <span className="font-semibold text-[#D71920]">{evt.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{evt.date}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {evt.startTime} – {evt.endTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#14213D]">{evt.registrationStatus}</span>
                      </div>

                      <h2 className="mt-2 font-heading text-xl font-bold text-[#14213D]">
                        {pickText(evt.title, evt.titleHi)}
                      </h2>

                      <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1">
                        {pickText(evt.description, evt.descriptionHi)}
                      </p>

                      <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs text-[#6B7280]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                          <span className="truncate">{evt.venue}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                          {t.events.capacity}: {evt.registrationCapacity}
                        </span>
                        <span className="inline-flex items-center gap-1.5 col-span-2 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                          {t.events.deadline}: {evt.registrationDeadline}
                        </span>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        {isRegistered ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>{t.events.registered}</span>
                            </span>
                            {evt.category !== 'Completed' && (
                              <button
                                type="button"
                                disabled={busyId === evt.id}
                                onClick={() => void handleCancel(evt)}
                                className="px-3.5 py-2 border border-slate-200 text-xs font-semibold text-[#252525] rounded-md hover:bg-[#F3F5F7] disabled:opacity-50"
                              >
                                {t.events.cancelRegistration}
                              </button>
                            )}
                          </>
                        ) : isOpen ? (
                          <button
                            type="button"
                            disabled={busyId === evt.id}
                            onClick={() => void handleRegister(evt)}
                            className="px-4 py-2 bg-[#D71920] text-white text-xs font-semibold rounded-md hover:bg-[#B51218] transition-colors disabled:opacity-50"
                          >
                            {user ? t.events.registerNow : t.events.signInToRegister}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#6B7280]">
                            {t.events.registrationClosed}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedEvent(evt)}
                          className="px-4 py-2 border border-[#14213D] text-[#14213D] text-xs font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors ml-auto"
                        >
                          {t.activities.viewDetails}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <PaginationBar
              visibleCount={pagination.visibleCount}
              totalItems={pagination.totalItems}
              hasMore={pagination.hasMore}
              onLoadMore={() => setVisibleCount((prev) => prev + pageStep)}
            />
          </>
        )}
      </section>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-modal-title"
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-slate-200">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#D71920]">
                  {selectedEvent.category} · {selectedEvent.date}
                </p>
                <h2 id="event-modal-title" className="mt-1 font-heading text-2xl font-bold text-[#14213D]">
                  {pickText(selectedEvent.title, selectedEvent.titleHi)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-3 py-1.5 border border-slate-200 rounded-md text-xs font-semibold text-[#252525] hover:bg-[#F3F5F7]"
              >
                {t.common.close}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3F5F7] p-4 rounded-lg text-xs text-[#252525]">
              <div>
                <span className="font-semibold text-[#14213D]">{t.events.venue}: </span>
                {selectedEvent.venue}
              </div>
              <div className="tabular-nums">
                <span className="font-semibold text-[#14213D]">Time: </span>
                {selectedEvent.startTime} – {selectedEvent.endTime}
              </div>
              <div className="tabular-nums">
                <span className="font-semibold text-[#14213D]">{t.events.deadline}: </span>
                {selectedEvent.registrationDeadline}
              </div>
              <div className="tabular-nums">
                <span className="font-semibold text-[#14213D]">{t.events.capacity}: </span>
                {selectedEvent.registrationCapacity}
              </div>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#252525] leading-relaxed">
              <p className="whitespace-pre-line">
                {pickText(selectedEvent.description, selectedEvent.descriptionHi)}
              </p>
              {selectedEvent.eligibility && (
                <div>
                  <h3 className="font-heading text-sm font-semibold text-[#14213D]">
                    {t.events.eligibility}
                  </h3>
                  <p className="mt-1 text-[#6B7280]">{selectedEvent.eligibility}</p>
                </div>
              )}
              {selectedEvent.organisingTeam && (
                <div>
                  <h3 className="font-heading text-sm font-semibold text-[#14213D]">
                    {t.activities.organisingTeam}
                  </h3>
                  <p className="mt-1 text-[#6B7280]">{selectedEvent.organisingTeam}</p>
                </div>
              )}
              {selectedEvent.instructions && (
                <div>
                  <h3 className="font-heading text-sm font-semibold text-[#14213D]">
                    {t.events.instructions}
                  </h3>
                  <p className="mt-1 text-[#6B7280] whitespace-pre-line">{selectedEvent.instructions}</p>
                </div>
              )}
              {selectedEvent.reportSummary && (
                <div className="p-4 bg-[#F3F5F7] border border-slate-200 rounded-lg">
                  <h3 className="font-heading text-sm font-semibold text-[#14213D]">Event Report</h3>
                  <p className="mt-1 text-[#252525] whitespace-pre-line">{selectedEvent.reportSummary}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
