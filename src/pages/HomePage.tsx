import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Calendar, MapPin, ShoppingBag, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  DEFAULT_STATISTICS,
  fetchActiveMerchandiseProducts,
  fetchPublishedAchievements,
  fetchPublishedActivities,
  fetchPublishedAlbums,
  fetchPublishedBlogPosts,
  fetchPublishedEvents,
} from '../firebase/services';
import type {
  Achievement,
  BlogPost,
  GalleryAlbum,
  MerchandiseProduct,
  NssActivity,
  NssEvent,
  SiteSettings,
  SiteStatistics,
} from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { DataErrorState } from '../components/PageFeedback';
import { AnimatedCounter, SectionReveal } from '../components/MotionPrimitives';
import { formatINR } from '../utils/store';
import { OFFICIAL_COLLEGE_LOGO, OFFICIAL_NSS_LOGO } from '../components/NssEmblem';

interface HomePageProps {
  settings: SiteSettings;
  statistics?: SiteStatistics;
}

const ADMIN_BUILDING_HERO = '/assets/aistudio/image_bccddb1c.png';

export const HomePage: React.FC<HomePageProps> = ({ settings, statistics }) => {
  const { t, pickText } = useI18n();
  const stats = statistics ?? DEFAULT_STATISTICS;
  const [activities, setActivities] = useState<NssActivity[]>([]);
  const [events, setEvents] = useState<NssEvent[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [products, setProducts] = useState<MerchandiseProduct[]>([]);
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const results = await Promise.allSettled([
      fetchPublishedActivities(6),
      fetchPublishedEvents(6),
      fetchPublishedBlogPosts(6),
      fetchActiveMerchandiseProducts(6),
      fetchPublishedAlbums(6),
      fetchPublishedAchievements(6),
    ]);

    const [actRes, evtRes, blogRes, prodRes, albRes, achRes] = results;
    let failedCount = 0;

    if (actRes.status === 'fulfilled') setActivities(actRes.value.slice(0, 3));
    else failedCount += 1;

    if (evtRes.status === 'fulfilled') {
      setEvents(evtRes.value.filter((e) => e.category !== 'Completed').slice(0, 3));
    } else failedCount += 1;

    if (blogRes.status === 'fulfilled') setBlogPosts(blogRes.value.slice(0, 3));
    else failedCount += 1;

    if (prodRes.status === 'fulfilled') setProducts(prodRes.value.slice(0, 3));
    else failedCount += 1;

    if (albRes.status === 'fulfilled') setAlbums(albRes.value.slice(0, 4));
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
      {/* 2. Institutional Hero — Authentic GEC Godda Administrative Building */}
      <section className="relative bg-[#14213D] text-white overflow-hidden border-b border-[#1E3158]">
        <div className="absolute inset-0">
          <SafeImage
            src={ADMIN_BUILDING_HERO}
            alt={t.home.heroAdminAlt}
            className="w-full h-full object-cover object-center"
            priority
            sizes="100vw"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#14213D]/95 via-[#14213D]/78 to-[#14213D]/40"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#14213D]/90 via-transparent to-[#14213D]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 lg:py-28">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <div className="inline-flex items-center gap-2 shrink-0">
                <img
                  src={settings.officialLogoUrl || OFFICIAL_NSS_LOGO}
                  alt="NSS Logo"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 object-contain rounded-full bg-white p-0.5 shrink-0"
                />
                <span className="w-px h-6 bg-white/40 shrink-0" aria-hidden="true" />
                <img
                  src={settings.collegeSealUrl || OFFICIAL_COLLEGE_LOGO}
                  alt="Government Engineering College Godda Logo"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 object-contain rounded-full bg-white p-0.5 shrink-0"
                />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {t.hero.kicker}
              </span>
            </div>

            <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.14]">
              <span className="block">
                {pickText(settings.heroTitle, settings.heroTitleHi, t.hero.titleLine1)}
              </span>
              <span className="block mt-2 text-[#D4A017] text-xl sm:text-2xl lg:text-3xl font-semibold">
                {t.hero.titleLine2}
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl">
              {pickText(settings.heroSubtitle, settings.heroSubtitleHi, t.hero.subtitle)}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/activities"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.exploreCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#14213D] text-sm font-semibold rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <span>{t.hero.joinCta}</span>
              </Link>
              <Link
                to="/certificate-verify"
                className="inline-flex items-center px-3 py-2 text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 whitespace-nowrap"
              >
                {t.hero.verifyCta}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Institutional Introduction to NSS GEC Godda */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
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
            <div className="mt-6 flex flex-wrap gap-6">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#14213D] hover:text-[#D71920] transition-colors"
              >
                <span>{t.home.learnMoreNss}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/community"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#6B7280] hover:text-[#14213D] transition-colors"
              >
                <span>{t.nav.community}</span>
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
        </SectionReveal>
      </section>

      {/* 4. Mission & Motto Highlight */}
      <section className="bg-[#14213D] text-white border-b border-[#1E3158]">
        <SectionReveal className="max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-14 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
            {t.home.missionKicker}
          </p>
          <h2 className="mt-2 font-heading text-2xl sm:text-4xl font-bold tracking-tight text-white">
            {t.home.missionHeadline}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed">
            {t.home.missionSubheadline}
          </p>
        </SectionReveal>
      </section>

      {/* 5. Impact Statistics (CMS / Verified Database Records) */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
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
                <AnimatedCounter
                  value={item.value}
                  className="font-heading text-3xl sm:text-4xl font-bold text-[#14213D]"
                />
                <span className="mt-2 text-xs sm:text-sm font-medium text-[#6B7280]">
                  {item.label}
                </span>
              </div>
            ))}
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

      {/* 6. Featured Activities */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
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
                <div key={n} className="h-80 bg-[#F3F5F7] border border-slate-200 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : activities.length === 0 ? (
            <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-8 text-center text-sm text-[#6B7280]">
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
        </SectionReveal>
      </section>

      {/* 7. Upcoming Events */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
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
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-[#6B7280]">
              {t.home.noEventsYet}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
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
        </SectionReveal>
      </section>

      {/* 8. Featured Blog Articles */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="font-heading text-2xl font-bold text-[#14213D]">
              {t.home.blogHeading}
            </h2>
            <Link
              to="/blog"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t.home.viewAllBlog}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {blogPosts.length === 0 ? (
            <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-8 text-center text-sm text-[#6B7280]">
              {t.home.noBlogYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {blogPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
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
                      <span className="tabular-nums">{post.readingTimeMinutes} {t.blog.minRead}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-semibold text-[#14213D] line-clamp-2">
                      {pickText(post.title, post.titleHi)}
                    </h3>
                    <p className="mt-2 text-sm text-[#6B7280] line-clamp-3 flex-1">
                      {pickText(post.excerpt, post.excerptHi)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#6B7280]">
                      <span>{post.authorName}</span>
                      <Link
                        to={`/blog/${post.slug || post.id}`}
                        className="font-semibold text-[#14213D] hover:text-[#D71920]"
                      >
                        {t.common.readMore}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 9. Volunteer Impact / Verified Unit Achievements */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="font-heading text-2xl font-bold text-[#14213D]">
              {t.home.impactStoriesHeading}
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
                  {ach.recipient && (
                    <p className="mt-3 pt-3 border-t border-slate-100 text-xs font-medium text-[#14213D]">
                      {t.achievements.recipient}: {ach.recipient}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 10. Official NSS Merchandise Store Preview */}
      <section className="bg-white border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="font-heading text-2xl font-bold text-[#14213D]">
              {t.home.storePreviewHeading}
            </h2>
            <Link
              to="/merchandise"
              className="text-sm font-semibold text-[#D71920] hover:text-[#B51218] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t.home.viewStore}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {products.length === 0 ? (
            <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg p-8 text-center text-sm text-[#6B7280]">
              {t.home.noStoreYet}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <Link
                  key={product.id}
                  to={`/merchandise/${product.slug || product.id}`}
                  className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-[#14213D] transition-colors"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#F3F5F7]">
                    <SafeImage
                      src={product.images?.[0]}
                      alt={pickText(product.name, product.nameHi)}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <span>{product.category}</span>
                      <span className={product.totalStock > 0 ? 'text-emerald-700 font-medium' : 'text-[#D71920]'}>
                        {product.totalStock > 0 ? t.store.inStock : t.store.outOfStock}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-heading text-base font-semibold text-[#14213D]">
                      {pickText(product.name, product.nameHi)}
                    </h3>
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="font-heading text-base font-bold text-[#14213D] tabular-nums">
                        {formatINR(product.priceINR)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920]">
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        {t.activities.viewDetails}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionReveal>
      </section>

      {/* 11. Campus & Field Gallery Preview */}
      <section className="bg-[#F3F5F7] border-b border-slate-200">
        <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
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
        </SectionReveal>
      </section>

      {/* 12. Join NSS Call-to-Action */}
      <section className="bg-[#14213D] text-white">
        <SectionReveal className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017]">
            {t.brand.motto}
          </p>
          <h2 className="mt-3 font-heading text-3xl sm:text-4xl font-bold text-white">
            {t.home.ctaHeadline}
          </h2>
          <p className="mt-4 text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {t.home.ctaBody}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#D71920] text-white text-sm font-semibold rounded-md hover:bg-[#B51218] transition-colors"
            >
              <span>{t.home.ctaButton}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/faqs"
              className="inline-flex items-center gap-2 px-6 py-3.5 border border-white/30 text-white text-sm font-semibold rounded-md hover:bg-white/10 transition-colors"
            >
              <span>{t.nav.faqs}</span>
            </Link>
          </div>
        </SectionReveal>
      </section>
    </div>
  );
};
