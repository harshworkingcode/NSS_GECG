import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Clock, Eye, Users } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useI18n } from '../../i18n/I18nContext';
import { trackAndFetchVisitorStats } from '../../firebase/services';
import type { SiteStatistics, VisitorPublicStats } from '../../types/nss';
import { computeHomeImpactSummary } from '../../utils/homepage';
import { SectionReveal } from '../MotionPrimitives';

interface ImpactStatsSectionProps {
  statistics: SiteStatistics;
  publishedActivitiesCount: number;
}

const AnimatedCounter: React.FC<{ value: number; active: boolean }> = ({ value, active }) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    const safeTarget = Math.max(0, Math.round(value));
    if (!active || prefersReducedMotion || safeTarget === 0) {
      setDisplayValue(safeTarget);
      return;
    }

    let rafId = 0;
    const durationMs = 900;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, active, prefersReducedMotion]);

  return <span className="tabular-nums">{displayValue.toLocaleString('en-IN')}</span>;
};

export const ImpactStatsSection: React.FC<ImpactStatsSectionProps> = ({
  statistics,
  publishedActivitiesCount,
}) => {
  const { t } = useI18n();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [visitorStats, setVisitorStats] = useState<VisitorPublicStats>({
    totalVisits: 0,
    uniqueVisitors: 0,
  });

  useEffect(() => {
    let cancelled = false;
    void trackAndFetchVisitorStats().then((stats) => {
      if (!cancelled) {
        setVisitorStats(stats);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEnteredView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const summary = useMemo(
    () =>
      computeHomeImpactSummary({
        statistics,
        liveActivitiesCount: publishedActivitiesCount,
        visitorCount: visitorStats.totalVisits,
      }),
    [statistics, visitorStats, publishedActivitiesCount]
  );

  const cards = [
    {
      key: 'volunteers',
      label: t.home.impactVolunteers,
      value: summary.volunteers,
      icon: Users,
      accentClass: 'text-[#14213D]',
    },
    {
      key: 'activities',
      label: t.home.impactActivities,
      value: summary.activitiesCompleted,
      icon: Award,
      accentClass: 'text-[#D71920]',
    },
    {
      key: 'hours',
      label: t.home.impactVerifiedHours,
      value: summary.verifiedHours,
      icon: Clock,
      accentClass: 'text-[#D4A017]',
    },
    {
      key: 'visitors',
      label: t.home.impactVisitors,
      value: summary.websiteVisitors,
      icon: Eye,
      accentClass: 'text-[#14213D]',
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="impact-stats"
      className="bg-white border-t border-slate-200"
      aria-labelledby="impact-stats-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            {t.home.impactKicker}
          </p>
          <h2
            id="impact-stats-heading"
            className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
          >
            {t.home.impactHeading}
          </h2>
          <p className="mt-2 text-sm text-[#6B7280]">{t.home.impactSubheading}</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.key}
                className="bg-[#F3F5F7]/75 border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${card.accentClass}`} aria-hidden="true" />
                </div>
                <div>
                  <p className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#14213D]">
                    <AnimatedCounter value={card.value} active={hasEnteredView} />
                  </p>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#4B5563]">
                    {card.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </SectionReveal>
    </section>
  );
};
