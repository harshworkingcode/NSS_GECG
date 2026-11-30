import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  ExternalLink,
  HeartHandshake,
  Leaf,
  MapPin,
  Quote,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '../i18n/I18nContext';
import { isSafeUrl } from '../utils/validation';
import {
  DEFAULT_COLLABORATORS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_OBJECTIVES,
  DEFAULT_PROFESSOR_MESSAGES,
  fetchPublishedActivities,
  fetchPublishedBlogPosts,
  fetchPublishedEvents,
} from '../firebase/services';
import type {
  BlogPost,
  CollaboratorItem,
  HeroSlideItem,
  NssActivity,
  NssEvent,
  NssObjectiveItem,
  ObjectiveIconKey,
  ProfessorMessageItem,
} from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState } from '../components/PageFeedback';
import { SectionReveal } from '../components/MotionPrimitives';
import {
  getActiveOrderedHeroSlides,
  getNextSlideIndex,
  getOrderedObjectives,
  getPrevSlideIndex,
  getVisibleCollaborators,
  getVisibleProfessorMessages,
} from '../utils/homepage';

interface HomePageProps {
  heroSlides?: HeroSlideItem[];
  objectives?: NssObjectiveItem[];
  collaborators?: CollaboratorItem[];
  professorMessages?: ProfessorMessageItem[];
}

const OBJECTIVE_ICON_MAP: Record<ObjectiveIconKey, React.ComponentType<{ className?: string }>> = {
  community: Users,
  needs: Compass,
  civic: ShieldCheck,
  knowledge: Cpu,
  leadership: Award,
  democracy: HeartHandshake,
  outreach: Leaf,
};

export const HomePage: React.FC<HomePageProps> = ({
  heroSlides,
  objectives,
  collaborators,
  professorMessages,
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
  const visibleProfessorMessages = useMemo(
    () => getVisibleProfessorMessages(professorMessages ?? DEFAULT_PROFESSOR_MESSAGES.items),
    [professorMessages]
  );

  // Hero slider state
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  // Professor slider state
  const [profIdx, setProfIdx] = useState(0);
  const [profPaused, setProfPaused] = useState(false);

  // Live database feeds
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<NssEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const results = await Promise.allSettled([
      fetchPublishedEvents(12),
      fetchPublishedActivities(8),
      fetchPublishedBlogPosts(8),
    ]);

    const [evtRes, actRes, blogRes] = results;
    let failedCount = 0;

    if (evtRes.status === 'fulfilled') {
      const activeEvents = evtRes.value.filter((e) => e.category !== 'Completed');
      setEvents((activeEvents.length > 0 ? activeEvents : evtRes.value).slice(0, 3));
    } else failedCount += 1;

    if (actRes.status === 'fulfilled') {
      setActivities(actRes.value.slice(0, 3));
    } else failedCount += 1;

    if (blogRes.status === 'fulfilled') {
      const sortedPosts = [...blogRes.value].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return (b.publishedDate || '').localeCompare(a.publishedDate || '');
      });
      setBlogPosts(sortedPosts.slice(0, 3));
    } else failedCount += 1;

    if (failedCount > 0) setLoadError(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadHomeData();
  }, [loadHomeData]);

  // Clamp indices when CMS arrays shrink
  useEffect(() => {
    if (heroIdx >= slides.length && slides.length > 0) setHeroIdx(0);
  }, [heroIdx, slides.length]);

  useEffect(() => {
    if (profIdx >= visibleProfessorMessages.length && visibleProfessorMessages.length > 0) {
      setProfIdx(0);
    }
  }, [profIdx, visibleProfessorMessages.length]);

  // Hero auto-advance
  useEffect(() => {
    if (slides.length <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => getNextSlideIndex(prev, slides.length));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slides.length, heroPaused]);

  // Professor messages auto-advance
  useEffect(() => {
    if (visibleProfessorMessages.length <= 1 || profPaused) return;
    const timer = window.setInterval(() => {
      setProfIdx((prev) => getNextSlideIndex(prev, visibleProfessorMessages.length));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [visibleProfessorMessages.length, profPaused]);

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEvent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent]);

  const currentHeroSlide = slides[heroIdx] || slides[0];
  const currentProf = visibleProfessorMessages[profIdx];

  return (
    <div>
      {/* 1. HERO IMAGE SLIDER — PURE PHOTOGRAPHS ONLY (ZERO TEXT, LOGOS, BUTTONS, OR OVERLAYS) */}
      <section
        className="relative w-full bg-[#F3F5F7] overflow-hidden border-b border-slate-200"
        aria-roledescription="carousel"
        aria-label={t.home.heroSlideLabel}
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="relative w-full h-[260px] sm:h-[430px] lg:h-[560px] xl:h-[620px]">
          <AnimatePresence mode="wait">
            {currentHeroSlide && (
              <motion.div
                key={currentHeroSlide.id}
                initial={{ opacity: 0.25 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.25 }}
                transition={{ duration: 0.5, ease: 'easeInOut' }}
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
                className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-white/80 sm:bg-white/90 hover:bg-white text-[#14213D] border border-slate-200 shadow-sm flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setHeroIdx((prev) => getNextSlideIndex(prev, slides.length))}
                aria-label={t.home.heroNextSlide}
                className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-white/80 sm:bg-white/90 hover:bg-white text-[#14213D] border border-slate-200 shadow-sm flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </button>

              <div
                className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/85 backdrop-blur-xs border border-slate-200/80"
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
                    className={`h-1.5 sm:h-2 rounded-full transition-all ${
                      idx === heroIdx
                        ? 'w-5 sm:w-6 bg-[#D71920]'
                        : 'w-1.5 sm:w-2 bg-[#14213D]/35 hover:bg-[#14213D]/65'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* 2. OUR OBJECTIVES */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="max-w-3xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.home.objectivesKicker}
            </p>
            <h2 className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.objectivesHeading}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#6B7280] leading-relaxed">
              {t.home.objectivesSubheading}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {orderedObjectives.map((obj, idx) => {
              const Icon = OBJECTIVE_ICON_MAP[obj.icon] || Users;
              const colSpan =
                orderedObjectives.length === 7
                  ? idx < 3
                    ? 'lg:col-span-4'
                    : 'lg:col-span-3'
                  : 'lg:col-span-4';

              return (
                <article
                  key={obj.id}
                  className={`${colSpan} bg-[#F3F5F7]/65 border border-slate-200 rounded-xl p-5 flex flex-col hover:border-slate-300 transition-colors`}
                >
                  <div className="flex items-center justify-between gap-3 mb-3.5">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#14213D] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#6B7280] tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                  <h3 className="font-heading text-base font-semibold text-[#14213D]">
                    {pickText(obj.title, obj.titleHi)}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                    {pickText(obj.description, obj.descriptionHi)}
                  </p>
                </article>
              );
            })}
          </div>
        </SectionReveal>
      </section>

      {loadError && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            <DataErrorState onRetry={() => void loadHomeData()} />
          </div>
        </section>
      )}

      {/* 3. LATEST EVENTS */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.latestEventsHeading}
            </h2>
            <Link
              to="/events"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{t.home.seeAllEvents}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
              {t.home.noEventsYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {events.map((evt) => (
                <article
                  key={evt.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <div className="aspect-[16/10] bg-[#F3F5F7] overflow-hidden">
                    <SafeImage
                      src={evt.coverImage}
                      alt={pickText(evt.title, evt.titleHi)}
                      className="w-full h-full object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#D71920]">{evt.category}</span>
                      <span className="font-medium text-[#14213D]">{evt.registrationStatus}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                      {pickText(evt.title, evt.titleHi)}
                    </h3>
                    <div className="mt-2 space-y-1 text-xs text-[#6B7280]">
                      <p className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                        <span>{evt.date}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#14213D] shrink-0" aria-hidden="true" />
                        <span className="truncate">{evt.venue}</span>
                      </p>
                    </div>
                    <p className="mt-3 text-sm text-[#4B5563] line-clamp-2 flex-1">
                      {pickText(evt.description, evt.descriptionHi)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(evt)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:text-[#D71920]"
                      >
                        <span>{t.activities.viewDetails}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <Link
                        to={`/events?id=${evt.id}`}
                        className="text-xs font-semibold text-[#D71920] hover:underline"
                      >
                        {evt.registrationStatus === 'Open' ? t.events.registerNow : t.home.seeAllEvents}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 4. RECENT ACTIVITIES (Visually Distinct Editorial Split Layout) */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.recentActivitiesHeading}
            </h2>
            <Link
              to="/activities"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{t.home.seeAllActivities}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-44 bg-[#F3F5F7] border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : activities.length === 0 ? (
            <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
              {t.home.noActivitiesYet}
            </div>
          ) : (
            <div className="space-y-5">
              {activities.map((act) => (
                <article
                  key={act.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 hover:border-slate-300 transition-colors"
                >
                  <div className="md:col-span-4 aspect-[16/10] md:aspect-auto md:min-h-[200px] bg-[#F3F5F7] overflow-hidden">
                    <SafeImage
                      src={act.coverImage}
                      alt={pickText(act.title, act.titleHi)}
                      className="w-full h-full object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                  <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                        <span className="font-semibold text-[#D71920] uppercase tracking-wider">
                          {act.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{act.date}</span>
                        {act.venue && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{act.venue}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-2 font-heading text-xl font-semibold text-[#14213D]">
                        {pickText(act.title, act.titleHi)}
                      </h3>
                      <p className="mt-2 text-sm text-[#4B5563] line-clamp-2 leading-relaxed">
                        {pickText(act.shortDescription, act.shortDescriptionHi)}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#6B7280] tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#14213D]" aria-hidden="true" />
                        {act.participantsCount} {t.activities.participants}
                      </span>
                      <Link
                        to={`/activities/${act.id}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#14213D] hover:text-[#D71920]"
                      >
                        <span>{t.home.viewActivity}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 5. OUR COLLABORATORS */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.home.collaboratorsKicker}
            </p>
            <h2 className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.collaboratorsHeading}
            </h2>
            <p className="mt-2 text-sm text-[#6B7280]">{t.home.collaboratorsSubheading}</p>
          </div>

          {visibleCollaborators.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-xs sm:text-sm text-[#6B7280] max-w-3xl mx-auto">
              {t.home.collaboratorsEmptyNote}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
              {visibleCollaborators.map((partner) => {
                const safeWebsiteUrl =
                  partner.websiteUrl && isSafeUrl(partner.websiteUrl) ? partner.websiteUrl : '';
                const cardInner = (
                  <div className="h-full bg-white border border-slate-200 rounded-xl p-4 flex flex-col items-center justify-center text-center gap-3 hover:border-[#14213D] transition-colors">
                    <div className="h-14 w-full flex items-center justify-center">
                      <SafeImage
                        src={partner.logoUrl}
                        alt={pickText(partner.name, partner.nameHi)}
                        className="max-h-14 max-w-[140px] object-contain"
                      />
                    </div>
                    <p className="font-heading text-xs font-semibold text-[#14213D] line-clamp-2 flex items-center gap-1">
                      <span>{pickText(partner.name, partner.nameHi)}</span>
                      {safeWebsiteUrl && (
                        <ExternalLink className="w-3 h-3 text-[#6B7280] shrink-0" aria-hidden="true" />
                      )}
                    </p>
                  </div>
                );

                return safeWebsiteUrl ? (
                  <a
                    key={partner.id}
                    href={safeWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block h-full"
                  >
                    {cardInner}
                  </a>
                ) : (
                  <div key={partner.id} className="h-full">
                    {cardInner}
                  </div>
                );
              })}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 6. BLOG & STORIES PREVIEW */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
                {t.home.blogPreviewHeading}
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">{t.home.blogPreviewSubheading}</p>
            </div>
            <Link
              to="/blog"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{t.home.viewAllBlog}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {blogPosts.length === 0 ? (
            <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-8 text-center text-sm text-[#6B7280]">
              {t.home.noBlogYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {blogPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  {post.coverImage && (
                    <div className="h-44 overflow-hidden bg-[#F3F5F7]">
                      <SafeImage
                        src={post.coverImage}
                        alt={pickText(post.title, post.titleHi)}
                        className="w-full h-full object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                      <BookOpen className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                      <span className="font-medium text-[#14213D]">{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{post.publishedDate}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                      {pickText(post.title, post.titleHi)}
                    </h3>
                    <p className="mt-2 text-sm text-[#4B5563] line-clamp-3 flex-1">
                      {pickText(post.excerpt, post.excerptHi)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                      <span>{post.authorName}</span>
                      <Link
                        to={`/blog/${post.slug || post.id}`}
                        className="font-semibold text-[#14213D] hover:text-[#D71920] inline-flex items-center gap-1"
                      >
                        <span>{t.common.readMore}</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 7. PROFESSORS' THOUGHTS / FACULTY MESSAGES SLIDER (Immediately Above Footer) */}
      <section
        className="bg-[#F3F5F7]"
        aria-roledescription="carousel"
        aria-label={t.home.professorsHeading}
        onMouseEnter={() => setProfPaused(true)}
        onMouseLeave={() => setProfPaused(false)}
      >
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
                {t.home.professorsKicker}
              </p>
              <h2 className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
                {t.home.professorsHeading}
              </h2>
              <p className="mt-1.5 text-sm text-[#6B7280]">{t.home.professorsSubheading}</p>
            </div>

            {visibleProfessorMessages.length > 1 && (
              <div className="inline-flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() =>
                    setProfIdx((prev) => getPrevSlideIndex(prev, visibleProfessorMessages.length))
                  }
                  aria-label={t.home.profPrevSlide}
                  className="w-9 h-9 rounded-full bg-white border border-slate-300 text-[#14213D] hover:border-[#14213D] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setProfIdx((prev) => getNextSlideIndex(prev, visibleProfessorMessages.length))
                  }
                  aria-label={t.home.profNextSlide}
                  className="w-9 h-9 rounded-full bg-white border border-slate-300 text-[#14213D] hover:border-[#14213D] flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {visibleProfessorMessages.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
              <div className="md:col-span-4 flex justify-center md:justify-start">
                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-xl bg-[#F3F5F7] border border-slate-200 flex flex-col items-center justify-center text-center p-4">
                  <UserCheck className="w-9 h-9 text-[#14213D]/40 mb-2" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[#6B7280]">Faculty Photo</span>
                </div>
              </div>
              <div className="md:col-span-8 space-y-3">
                <Quote className="w-7 h-7 text-[#D71920]/70" aria-hidden="true" />
                <p className="text-base sm:text-lg text-[#14213D] font-medium leading-relaxed">
                  {t.home.professorsEditableTitle}
                </p>
                <p className="text-sm text-[#6B7280] leading-relaxed">
                  {t.home.professorsEditableBody}
                </p>
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-[#D71920]">
                    {t.home.professorsEditableRole}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <AnimatePresence mode="wait">
                {currentProf && (
                  <motion.div
                    key={currentProf.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-center"
                  >
                    <div className="md:col-span-4 flex justify-center md:justify-start">
                      <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-2xl overflow-hidden border border-slate-200 bg-[#F3F5F7] shrink-0">
                        <SafeImage
                          src={currentProf.photoUrl}
                          alt={`${currentProf.fullName} — ${pickText(
                            currentProf.designation,
                            currentProf.designationHi
                          )}`}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-8 space-y-4">
                      <Quote className="w-7 h-7 text-[#D71920]" aria-hidden="true" />
                      <blockquote className="text-base sm:text-xl text-[#14213D] leading-relaxed font-medium">
                        “{pickText(currentProf.quote, currentProf.quoteHi)}”
                      </blockquote>
                      <div className="pt-3 border-t border-slate-100">
                        <p className="font-heading text-base font-bold text-[#14213D]">
                          {currentProf.fullName}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-[#D71920] mt-0.5">
                          {pickText(currentProf.designation, currentProf.designationHi)}
                        </p>
                        {currentProf.department && (
                          <p className="text-xs text-[#6B7280] mt-0.5">
                            {pickText(currentProf.department, currentProf.departmentHi)}
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {visibleProfessorMessages.length > 1 && (
                <div className="flex items-center justify-center gap-2" role="tablist" aria-label={t.home.professorsHeading}>
                  {visibleProfessorMessages.map((msg, idx) => (
                    <button
                      key={msg.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === profIdx}
                      aria-label={`${msg.fullName}`}
                      onClick={() => setProfIdx(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === profIdx ? 'w-6 bg-[#D71920]' : 'w-2 bg-[#14213D]/25 hover:bg-[#14213D]/50'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* Event Details Modal (Opened directly from Latest Events "View Details") */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-event-modal-title"
        >
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-slate-200 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#D71920]">
                  {selectedEvent.category} · {selectedEvent.date}
                </p>
                <h3 id="home-event-modal-title" className="mt-1 font-heading text-2xl font-bold text-[#14213D]">
                  {pickText(selectedEvent.title, selectedEvent.titleHi)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t.common.close}
                className="p-2 border border-slate-200 rounded-md text-[#252525] hover:bg-[#F3F5F7]"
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
                <span>
                  {selectedEvent.registrationStatus === 'Open'
                    ? t.events.registerNow
                    : t.home.seeAllEvents}
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
