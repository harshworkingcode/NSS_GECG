import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { CollaboratorItem } from '../../types/nss';
import { isSafeUrl } from '../../utils/validation';
import { SafeImage } from '../SafeImage';
import { SectionReveal } from '../MotionPrimitives';

interface CollaboratorsSectionProps {
  collaborators: CollaboratorItem[];
}

export const CollaboratorsSection: React.FC<CollaboratorsSectionProps> = ({
  collaborators,
}) => {
  const { t, pickText } = useI18n();

  return (
    <section
      id="our-collaborators"
      className="bg-white border-b border-slate-200"
      aria-labelledby="our-collaborators-heading"
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14">
        <div className="text-center max-w-2xl mx-auto mb-9">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            {t.home.collaboratorsKicker}
          </p>
          <h2
            id="our-collaborators-heading"
            className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]"
          >
            {t.home.collaboratorsHeading}
          </h2>
          <p className="mt-2 text-sm text-[#6B7280]">{t.home.collaboratorsSubheading}</p>
        </div>

        {collaborators.length === 0 ? (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-6 text-center text-xs sm:text-sm text-[#6B7280] max-w-3xl mx-auto">
            {t.home.collaboratorsEmptyNote}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {collaborators.map((partner) => {
              const safeWebsiteUrl =
                partner.websiteUrl && isSafeUrl(partner.websiteUrl) ? partner.websiteUrl : '';
              const name = pickText(partner.name, partner.nameHi);
              const description = pickText(partner.description, partner.descriptionHi);

              const cardInner = (
                <div className="h-full bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-center text-center gap-3 hover:border-[#14213D] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200">
                  <div className="h-16 w-full flex items-center justify-center bg-white">
                    <SafeImage
                      src={partner.logoUrl}
                      alt={name}
                      className="max-h-16 max-w-[155px] w-auto h-auto object-contain"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="font-heading text-xs sm:text-sm font-semibold text-[#14213D] inline-flex items-center justify-center gap-1">
                      <span>{name}</span>
                      {safeWebsiteUrl && (
                        <ExternalLink className="w-3 h-3 text-[#6B7280] shrink-0" aria-hidden="true" />
                      )}
                    </p>
                    {description && (
                      <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed">
                        {description}
                      </p>
                    )}
                  </div>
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
  );
};
