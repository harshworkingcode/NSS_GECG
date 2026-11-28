import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Download, MapPin, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { fetchActivityById } from '../firebase/services';
import type { NssActivity } from '../types/nss';
import { SafeImage } from '../components/SafeImage';
import { applyDocumentSeoOverrides } from '../components/SeoManager';
import { DataErrorState } from '../components/PageFeedback';
import { isSafeUrl } from '../utils/validation';

export const ActivityDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t, lang, pickText } = useI18n();
  const [activity, setActivity] = useState<NssActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadActivity = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const res = await fetchActivityById(id);
      setActivity(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    if (!activity) return;
    applyDocumentSeoOverrides({
      pathname: `/activities/${activity.id}`,
      lang,
      title: pickText(activity.title, activity.titleHi),
      description: pickText(activity.shortDescription, activity.shortDescriptionHi),
      image: activity.coverImage,
    });
  }, [activity, lang, pickText]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <div className="h-64 bg-[#F3F5F7] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <DataErrorState onRetry={() => void loadActivity()} />
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-base text-[#6B7280]">{t.common.noData}</p>
        <Link
          to="/activities"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#14213D] hover:text-[#D71920]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.activities.backToList}</span>
        </Link>
      </div>
    );
  }

  return (
    <article className="bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Link
          to="/activities"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14213D] hover:text-[#D71920]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.activities.backToList}</span>
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
          <span className="font-semibold text-[#D71920]">{activity.category}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {activity.date}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            {activity.venue}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {activity.participantsCount} {t.activities.participants}
          </span>
        </div>

        <h1 className="mt-3 font-heading text-3xl sm:text-4xl font-bold text-[#14213D]">
          {pickText(activity.title, activity.titleHi)}
        </h1>

        {activity.coverImage && (
          <div className="mt-8 rounded-xl overflow-hidden border border-slate-200 max-h-[440px]">
            <SafeImage
              src={activity.coverImage}
              alt={pickText(activity.title, activity.titleHi)}
              className="w-full h-full object-cover"
              priority
              sizes="(max-width: 896px) 100vw, 896px"
            />
          </div>
        )}

        <div className="mt-8 prose max-w-none text-[#252525] leading-relaxed whitespace-pre-line">
          {pickText(activity.description, activity.descriptionHi)}
        </div>

        {activity.organisingTeam && (
          <div className="mt-8 p-5 bg-[#F3F5F7] border border-slate-200 rounded-lg">
            <h2 className="font-heading text-sm font-semibold text-[#14213D]">
              {t.activities.organisingTeam}
            </h2>
            <p className="mt-1 text-sm text-[#252525]">{activity.organisingTeam}</p>
          </div>
        )}

        {activity.reportUrl && isSafeUrl(activity.reportUrl) && (
          <div className="mt-6">
            <a
              href={activity.reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14213D] text-white text-sm font-semibold rounded-md hover:bg-[#1E3158] transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{t.activities.downloadReport}</span>
            </a>
          </div>
        )}

        {activity.galleryImages && activity.galleryImages.length > 0 && (
          <div className="mt-10">
            <h2 className="font-heading text-xl font-bold text-[#14213D] mb-4">
              {t.nav.gallery}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activity.galleryImages.map((imgUrl, idx) => (
                <div key={idx} className="rounded-lg overflow-hidden border border-slate-200 aspect-[4/3]">
                  <SafeImage
                    src={imgUrl}
                    alt={`${activity.title} photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
