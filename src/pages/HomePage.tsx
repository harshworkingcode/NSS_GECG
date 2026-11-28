import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin, FileText, Award, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  DEFAULT_STATISTICS,
  fetchPublishedAchievements,
  fetchPublishedActivities,
  fetchPublishedAlbums,
  fetchPublishedEvents,
  fetchPublishedNotices,
} from '../firebase/services';
import type {
  Achievement,
  GalleryAlbum,
  NssActivity,
  NssEvent,
  NssNotice,
  SiteSettings,
  SiteStatistics,
} from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState } from '../components/PageFeedback';

interface HomePageProps {
  settings: SiteSettings;
  statistics?: SiteStatistics;
}

const HERO_IMAGE = '/src/assets/images/hero_nss_service_1795836423855.jpg';

export const HomePage: React.FC<HomePageProps> = ({ settings, statistics }) => {
  const { t, pickText } = useI18n();
  const stats = statistics ?? DEFAULT_STATISTICS;
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [notices, setNotices] = useState<NssNotice[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const results = await Promise.allSettled([
      fetchPublishedActivities(6),
      fetchPublishedEvents(6),
      fetchPublishedAlbums(6),
      fetchPublishedNotices(6),
      fetchPublishedAchievements(6),
    ]);

    const [actRes, evtRes, albRes, notRes, achRes] = results;
    let failedCount = 0;

    if (actRes.status === 'fulfilled') setActivities(actRes.value.slice(0, 3));
    else failedCount += 1;

    if (evtRes.status === 'fulfilled') {
      setEvents(evtRes.value.filter((e) => e.category !== 'Completed').slice(0, 3));
    } else failedCount += 1;

    if (albRes.status === 'fulfilled') setAlbums(albRes.value.slice(0, 4));
    else failedCount += 1;

    if (notRes.status === 'fulfilled') setNotices(notRes.value.slice(0, 4));
    else failedCount += 1;

    if (achRes.status === 'fulfilled') setAchievements(achRes.value.slice(0, 3));
    else failedCount += 1;

    if (failedCount > 0) setLoadError(true);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadHomeData();
  }, [loadHomeData]);

  const statItems = [
    { label: t.stats.volunteers, value: stats.totalVolunteers },
    { label: t.stats.activities, value: stats.totalActivities },
    { label: t.stats.events, value: stats.totalEvents },
    { label: t.stats.outreach, value: stats.communityOutreachInitiatives },
    { label: t.stats.bloodDonation, value: stats.bloodDonationInitiatives },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.hero.kicker}
            </p>
            <h1 className="mt-3 font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-[#14213D] leading-[1.15]">
              <span className="block">{pickText(settings.heroTitle, settings.heroTitleHi, t.hero.titleLine1)}</span>
              <span className="block mt-1 text-[#252525] font-semibold text-2xl sm:text-3xl lg:text-[2.15rem]">
                {t.hero.titleLine2}
              </span>
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-slate-200 py-2">
              <span className="text-xs uppercase tracking-widest text-[#6B7280] font-medium">
                {t.brand.tagline}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">·</span>
              <span className="font-heading text-sm font-bold tracking-wider text-[#D71920]">
                {t.hero.mottoLabel}
              </span>
            </div>

            <p className="mt-5 text-base sm:text-lg text-[#6B7280] leading-relaxed max-w-xl">
              {pickText(settings.heroSubtitle, settings.heroSubtitleHi, t.hero.subtitle)}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.joinCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/activities"
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#14213D] text-[#14213D] text-sm font-semibold rounded-md hover:bg-[#F3F5F7] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.exploreCta}</span>
              </Link>
              <Link
                to="/certificate-verify"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#14213D] hover:text-[#D71920] underline underline-offset-4 whitespace-nowrap"
              >
                <span>{t.hero.verifyCta}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-[#F3F5F7]">
              <SafeImage
                src={HERO_IMAGE}
                alt="NSS GEC Godda student volunteers planting saplings during campus community service"
                className="w-full h-full object-cover"
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#14213D]/90 via-[#14213D]/45 to-transparent p-5">
                <p className="text-xs font-medium text-slate-200 tracking-wide">
                  {t.brand.collegeName}
                </p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  {t.brand.tagline}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section (Dynamic from Admin CMS — zero invented stats) */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#14213D]">
                {t.stats.heading}
              </h2>
              <p className="text-sm text-[#6B7280] mt-1">{t.stats.subheading}</p>
            </div>
            <p className="text-xs text-[#6B7280]">{t.stats.awaitingDataNote}</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {statItems.map((item) => (
              <div
                key={item.label}
                className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
              >
                <span className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D] tabular-nums">
                  {item.value}
                </span>
                <span className="mt-2 text-xs sm:text-sm font-medium text-[#6B7280]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Institutional Introduction */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.home.introKicker}
            </p>
            <h2 className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.introHeading}
            </h2>
            <p className="mt-4 text-base text-[#252525] leading-relaxed max-w-2xl">
              {t.home.introBody}
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                to="/about-nss"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#14213D] hover:text-[#D71920] transition-colors"
              >
                <span>{t.home.learnMoreNss}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about-unit"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#6B7280] hover:text-[#14213D] transition-colors"
              >
                <span>{t.nav.aboutUnit}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="rounded-lg overflow-hidden border border-slate-200 aspect-[4/3]">
              <SafeImage
                src="/src/assets/images/activity_literacy_drive_1795836425153.jpg"
                alt="Student volunteers conducting rural education outreach"
                className="w-full h-full object-cover"
                sizes="(max-width: 1024px) 50vw, 22vw"
              />
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-200 aspect-[4/3]">
              <SafeImage
                src="/src/assets/images/activity_blood_donation_1795836424318.jpg"
                alt="Institutional blood donation awareness and registration camp"
                className="w-full h-full object-cover"
                sizes="(max-width: 1024px) 50vw, 22vw"
              />
            </div>
          </div>
        </div>
      </section>

      {loadError && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            <DataErrorState onRetry={() => void loadHomeData()} />
          </div>
        </section>
      )}

      {/* Featured Activities */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="font-heading text-2xl font-bold text-[#14213D]">
              {t.home.featuredActivities}
            </h2>
            <Link
              to="/activities"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t.home.viewAllActivities}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : activities.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-[#6B7280]">
              {t.home.noActivitiesYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activities.map((act) => (
                <article
                  key={act.id}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <div className="h-48 overflow-hidden bg-[#F3F5F7]">
                    <SafeImage
                      src={act.coverImage}
                      alt={pickText(act.title, act.titleHi)}
                      className="w-full h-full object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                      <span className="font-medium text-[#D71920]">{act.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{act.date}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                      {pickText(act.title, act.titleHi)}
                    </h3>
                    <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1">
                      {pickText(act.shortDescription, act.shortDescriptionHi)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        {act.participantsCount} {t.activities.participants}
                      </span>
                      <Link
                        to={`/activities/${act.id}`}
                        className="font-semibold text-[#14213D] hover:text-[#D71920]"
                      >
                        {t.activities.viewDetails}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Events & Latest Notices Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Upcoming Events */}
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.home.upcomingEvents}
              </h2>
              <Link
                to="/events"
                className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t.home.viewAllEvents}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {events.length === 0 ? (
              <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-6 text-sm text-[#6B7280]">
                {t.home.noEventsYet}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                {events.map((evt) => (
                  <div key={evt.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                        <span className="font-semibold text-[#14213D]">{evt.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {evt.date}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{evt.registrationStatus}</span>
                      </div>
                      <h3 className="mt-1.5 font-heading text-base font-semibold text-[#14213D]">
                        {pickText(evt.title, evt.titleHi)}
                      </h3>
                      <p className="mt-1 text-xs text-[#6B7280] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        {evt.venue}
                      </p>
                    </div>
                    <Link
                      to="/events"
                      className="px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-md hover:bg-[#1E3158] transition-colors whitespace-nowrap self-start sm:self-center"
                    >
                      {evt.registrationStatus === 'Open' ? t.events.registerNow : t.activities.viewDetails}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Latest Notices */}
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.home.latestNotices}
              </h2>
              <Link
                to="/notices"
                className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t.home.viewAllNotices}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            {notices.length === 0 ? (
              <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-6 text-sm text-[#6B7280]">
                {t.home.noNoticesYet}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                {notices.map((notice) => (
                  <div key={notice.id} className="p-4">
                    <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                      <FileText className="w-3.5 h-3.5 text-[#D71920]" aria-hidden="true" />
                      <span className="font-medium text-[#14213D]">{notice.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{notice.date}</span>
                      {notice.pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#92400E]">{t.notices.pinnedLabel}</span>
                        </>
                      )}
                    </div>
                    <Link
                      to="/notices"
                      className="mt-1.5 block font-heading text-sm font-semibold text-[#14213D] hover:text-[#D71920]"
                    >
                      {pickText(notice.title, notice.titleHi)}
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Featured Gallery & Achievements */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-12">
          {/* Gallery */}
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.home.featuredGallery}
              </h2>
              <Link
                to="/gallery"
                className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t.home.viewGallery}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            {albums.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-[#6B7280]">
                {t.home.noGalleryYet}
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {albums.map((album) => (
                  <Link
                    key={album.id}
                    to="/gallery"
                    className="group bg-white border border-slate-200 rounded-lg overflow-hidden"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-[#F3F5F7]">
                      <SafeImage
                        src={album.coverImage}
                        alt={pickText(album.title, album.titleHi)}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    </div>
                    <div className="p-3">
                      <p className="text-xs text-[#6B7280] tabular-nums">
                        {album.category} · {album.eventDate}
                      </p>
                      <p className="mt-1 font-heading text-sm font-semibold text-[#14213D] line-clamp-1">
                        {pickText(album.title, album.titleHi)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Achievements */}
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="font-heading text-2xl font-bold text-[#14213D]">
                {t.home.achievementsHeading}
              </h2>
              <Link
                to="/achievements"
                className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t.home.viewAllAchievements}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            {achievements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-[#6B7280]">
                {t.home.noAchievementsYet}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {achievements.map((ach) => (
                  <div key={ach.id} className="bg-white border border-slate-200 rounded-lg p-5">
                    <div className="flex items-center gap-2 text-xs text-[#92400E] font-semibold">
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>{ach.awardCategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-[#6B7280] font-normal">{ach.date}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-base font-semibold text-[#14213D]">
                      {pickText(ach.title, ach.titleHi)}
                    </h3>
                    <p className="mt-2 text-sm text-[#6B7280] line-clamp-3">
                      {pickText(ach.description, ach.descriptionHi)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Volunteer Call-to-Action */}
      <section className="bg-[#14213D] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
            {t.brand.motto}
          </p>
          <h2 className="mt-3 font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.home.ctaHeadline}
          </h2>
          <p className="mt-4 text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {t.home.ctaBody}
          </p>
          <div className="mt-8">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors"
            >
              <span>{t.home.ctaButton}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
