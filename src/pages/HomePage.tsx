import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import {
  DEFAULT_COLLABORATORS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_OBJECTIVES,
  DEFAULT_PROFESSOR_MESSAGES,
  DEFAULT_STATISTICS,
  fetchPublishedActivities,
  fetchPublishedEvents,
  fetchPublishedLatestUpdates,
} from '../firebase/services';
import type {
  CollaboratorItem,
  HeroSlideItem,
  LatestUpdateItem,
  NssActivity,
  NssEvent,
  NssObjectiveItem,
  ProfessorMessageItem,
  SiteStatistics,
} from '../types/nss';
import { DataErrorState } from '../components/PageFeedback';
import { LatestUpdatesSection } from '../components/home/LatestUpdatesSection';
import { ObjectivesSection } from '../components/home/ObjectivesSection';
import { LatestEventsSection } from '../components/home/LatestEventsSection';
import { RecentActivitiesSection } from '../components/home/RecentActivitiesSection';
import { CollaboratorsSection } from '../components/home/CollaboratorsSection';
import { VoicesCarouselSection } from '../components/home/VoicesCarouselSection';
import { ImpactStatsSection } from '../components/home/ImpactStatsSection';
import {
  getActiveOrderedHeroSlides,
  getNextSlideIndex,
  getOrderedObjectives,
  getPrevSlideIndex,
  getVisibleCollaborators,
  getVisibleVoices,
} from '../utils/homepage';

interface HomePageProps {
  heroSlides?: HeroSlideItem[];
  objectives?: NssObjectiveItem[];
  collaborators?: CollaboratorItem[];
  professorMessages?: ProfessorMessageItem[];
  statistics?: SiteStatistics;
}

export const HomePage: React.FC<HomePageProps> = ({
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
  statistics,
}) => {
  const { t, pickText } = useI18n();

  const slides = useMemo(
    () => getActiveOrderedHeroSlides(heroSlides ?? DEFAULT_HERO_SLIDES.slides),
    [heroSlides]
  );
  const orderedObjectives = useMemo(
    () => getOrderedObjectives(objectives ?? DEFAULT_OBJECTIVES.items),
    [objectives]
  );
  const visibleCollaborators = useMemo(
    () => getVisibleCollaborators(collaborators ?? DEFAULT_COLLABORATORS.items),
    [collaborators]
  );
  const visibleVoices = useMemo(
    () => getVisibleVoices(professorMessages ?? DEFAULT_PROFESSOR_MESSAGES.items),
    [professorMessages]
  );

  // Hero slider state
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  // Live database feeds
  const [latestUpdates, setLatestUpdates] = useState<LatestUpdateItem[]>([]);
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<NssEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const results = await Promise.allSettled([
      fetchPublishedLatestUpdates(40),
      fetchPublishedEvents(16),
      fetchPublishedActivities(12),
    ]);

    const [updatesRes, evtRes, actRes] = results;
    let failedCount = 0;

    if (updatesRes.status === 'fulfilled') {
      setLatestUpdates(updatesRes.value);
    } else failedCount += 1;

    if (evtRes.status === 'fulfilled') {
      setEvents(evtRes.value);
    } else failedCount += 1;

    if (actRes.status === 'fulfilled') {
      setActivities(actRes.value);
    } else failedCount += 1;

    if (failedCount > 0) setLoadError(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadHomeData();
  }, [loadHomeData]);

  // Clamp hero slide index when CMS array shrinks
  useEffect(() => {
    if (heroIdx >= slides.length && slides.length > 0) {
      setHeroIdx(0);
    }
  }, [heroIdx, slides.length]);

  // Hero auto-advance
  useEffect(() => {
    if (slides.length <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => getNextSlideIndex(prev, slides.length));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slides.length, heroPaused]);

  // Escape key closes event details dialog
  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEvent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const currentHeroSlide = slides[heroIdx] || slides[0];

  return (
    <div>
      {/* SECTION 2 (after Header): HERO IMAGE SLIDER — PURE PHOTOGRAPHS ONLY */}
      <section
        className="relative w-full bg-[#F3F5F7] overflow-hidden border-b border-slate-200"
        aria-roledescription="carousel"
        aria-label={t.home.heroSlideLabel}
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="relative w-full h-[270px] sm:h-[430px] lg:h-[550px] xl:h-[600px]">
          <AnimatePresence initial={false}>
            {currentHeroSlide && (
              <motion.div
                key={currentHeroSlide.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
                className="absolute inset-0"
              >
                <img
                  src={currentHeroSlide.imageUrl}
                  alt={pickText(
                    currentHeroSlide.altText,
                    currentHeroSlide.altTextHi,
                    t.home.heroAdminAlt
                  )}
                  loading="eager"
                  decoding="async"
                  fetchPriority={heroIdx === 0 ? 'high' : 'auto'}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${
                    currentHeroSlide.focalPoint === 'top' ? 'object-[50%_28%]' : 'object-center'
                  }`}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setHeroIdx((prev) => getPrevSlideIndex(prev, slides.length))}
                aria-label={t.home.heroPrevSlide}
                className="absolute left-2.5 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/85 sm:bg-white/90 hover:bg-white text-[#14213D] border border-slate-200 shadow-sm flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setHeroIdx((prev) => getNextSlideIndex(prev, slides.length))}
                aria-label={t.home.heroNextSlide}
                className="absolute right-2.5 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/85 sm:bg-white/90 hover:bg-white text-[#14213D] border border-slate-200 shadow-sm flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>

              <div
                className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/85 backdrop-blur-xs border border-slate-200/80"
                role="tablist"
                aria-label={t.home.heroSlideLabel}
              >
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === heroIdx}
                    aria-label={`${t.home.heroSlideLabel} ${idx + 1}`}
                    onClick={() => setHeroIdx(idx)}
                    className="py-1 px-0.5 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`block h-1.5 sm:h-2 rounded-full transition-all duration-200 ${
                        idx === heroIdx
                          ? 'w-5 sm:w-6 bg-[#D71920]'
                          : 'w-1.5 sm:w-2 bg-[#14213D]/35 hover:bg-[#14213D]/65'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {loadError && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <DataErrorState onRetry={() => void loadHomeData()} />
          </div>
        </section>
      )}

      {/* SECTION 3: LATEST UPDATES */}
      <LatestUpdatesSection updates={latestUpdates} loading={loading} />

      {/* SECTION 4: OUR OBJECTIVES */}
      <ObjectivesSection objectives={orderedObjectives} />

      {/* SECTION 5: OUR LATEST EVENTS */}
      <LatestEventsSection
        events={events}
        loading={loading}
        onSelectEvent={(evt) => setSelectedEvent(evt)}
      />

      {/* SECTION 6: RECENT ACTIVITIES */}
      <RecentActivitiesSection activities={activities} loading={loading} />

      {/* SECTION 7: OUR COLLABORATORS */}
      <CollaboratorsSection collaborators={visibleCollaborators} />

      {/* SECTION 8: VOICES OF NSS GEC GODDA */}
      <VoicesCarouselSection voices={visibleVoices} />

      {/* SECTION 9: NSS IMPACT & WEBSITE VISITOR STATISTICS (Immediately Above Footer) */}
      <ImpactStatsSection
        statistics={statistics ?? DEFAULT_STATISTICS}
        publishedActivitiesCount={activities.length}
      />

      {/* Event Details Modal (Opened directly from Our Latest Events "View Details") */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-event-modal-title"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-8 border border-slate-200 shadow-xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#D71920]">
                  {selectedEvent.category} · {selectedEvent.date}
                </p>
                <h3
                  id="home-event-modal-title"
                  className="mt-1 font-heading text-xl sm:text-2xl font-bold text-[#14213D]"
                >
                  {pickText(selectedEvent.title, selectedEvent.titleHi)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t.common.close}
                className="p-2 border border-slate-200 rounded-md text-[#252525] hover:bg-[#F3F5F7] min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F3F5F7] p-4 rounded-lg text-xs text-[#252525]">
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

            <p className="text-sm text-[#252525] leading-relaxed whitespace-pre-line">
              {pickText(selectedEvent.description, selectedEvent.descriptionHi)}
            </p>

            <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 border border-slate-200 rounded-md text-xs font-semibold text-[#252525] hover:bg-[#F3F5F7]"
              >
                {t.common.close}
              </button>
              <Link
                to={`/events?id=${selectedEvent.id}`}
                onClick={() => setSelectedEvent(null)}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#D71920] text-white rounded-md text-xs font-semibold hover:bg-[#B51218]"
              >
                <span>{t.home.seeAllEvents}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
