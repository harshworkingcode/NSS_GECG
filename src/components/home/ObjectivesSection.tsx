import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import type { NssObjectiveItem } from '../../types/nss';
import { resolveObjectiveIllustration } from '../../assets/objectives';
import { SectionReveal } from '../MotionPrimitives';

interface ObjectivesSectionProps {
  objectives: NssObjectiveItem[];
}

export const ObjectivesSection: React.FC<ObjectivesSectionProps> = ({ objectives }) => {
  const { t, pickText } = useI18n();

  return (
    <section
      id="our-objectives"
      className="bg-[#F3F5F7] border-b border-slate-200"
      aria-labelledby="our-objectives-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            {t.home.objectivesKicker}
          </p>
          <h2
            id="our-objectives-heading"
            className="mt-2 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
          >
            {t.home.objectivesHeading}
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#6B7280] leading-relaxed">
            {t.home.objectivesSubheading}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {objectives.map((obj, idx) => {
            const title = pickText(obj.title, obj.titleHi);
            const description = pickText(obj.description, obj.descriptionHi);
            const imageSrc = resolveObjectiveIllustration(obj.id, obj.icon, obj.imageUrl);

            return (
              <article
                key={obj.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
              >
                <div className="aspect-[5/4] bg-[#EEF1F5] border-b border-slate-100 overflow-hidden">
                  <img
                    src={imageSrc}
                    alt={title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <span className="font-mono text-xs font-bold text-[#D71920] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-1.5 font-heading text-base font-semibold text-[#14213D]">
                    {title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#4B5563] leading-relaxed flex-1">
                    {description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </SectionReveal>
    </section>
  );
};
