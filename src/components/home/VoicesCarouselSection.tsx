import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useI18n } from '../../i18n/I18nContext';
import type { ProfessorMessageItem } from '../../types/nss';
import { getNextSlideIndex, getPrevSlideIndex } from '../../utils/homepage';
import { computeInitials } from '../../utils/validation';
import { SafeImage } from '../SafeImage';
import { SectionReveal } from '../MotionPrimitives';

interface VoicesCarouselSectionProps {
  voices: ProfessorMessageItem[];
}

export const VoicesCarouselSection: React.FC<VoicesCarouselSectionProps> = ({ voices }) => {
  const { t, pickText } = useI18n();
  const prefersReducedMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeIdx >= voices.length && voices.length > 0) {
      setActiveIdx(0);
    }
  }, [activeIdx, voices.length]);

  useEffect(() => {
    if (voices.length <= 1 || paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIdx((prev) => getNextSlideIndex(prev, voices.length));
    }, 5500);
    return () => window.clearInterval(timer);
  }, [voices.length, paused, prefersReducedMotion]);

  const handlePrev = () => {
    if (voices.length <= 1) return;
    setDirection(-1);
    setActiveIdx((prev) => getPrevSlideIndex(prev, voices.length));
  };

  const handleNext = () => {
    if (voices.length <= 1) return;
    setDirection(1);
    setActiveIdx((prev) => getNextSlideIndex(prev, voices.length));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null || voices.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    const delta = startX - endX;
    if (delta > 40) {
      handleNext();
    } else if (delta < -40) {
      handlePrev();
    }
  };

  const currentVoice = voices[activeIdx];

  return (
    <section
      id="voices-of-nss"
      className="bg-[#F3F5F7] border-b border-slate-200"
      aria-roledescription="carousel"
      aria-label={t.home.voicesHeading}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <SectionReveal className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              {t.home.voicesKicker}
            </p>
            <h2 className="mt-1.5 font-heading text-2xl sm:text-3xl font-bold text-[#14213D]">
              {t.home.voicesHeading}
            </h2>
            <p className="mt-1.5 text-sm text-[#6B7280] max-w-2xl">
              {t.home.voicesSubheading}
            </p>
          </div>

          {voices.length > 1 && (
            <div className="inline-flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t.home.voicePrevSlide}
                className="w-11 h-11 rounded-full bg-white border border-slate-300 text-[#14213D] hover:border-[#14213D] hover:bg-slate-50 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label={t.home.voiceNextSlide}
                className="w-11 h-11 rounded-full bg-white border border-slate-300 text-[#14213D] hover:border-[#14213D] hover:bg-slate-50 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14213D]"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {voices.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-4xl mx-auto text-center space-y-2">
            <Quote className="w-7 h-7 text-[#D71920]/70 mx-auto" aria-hidden="true" />
            <p className="text-sm sm:text-base text-[#4B5563] max-w-2xl mx-auto">
              {t.home.voicesEmptyNote}
            </p>
          </div>
        ) : (
          <div
            className="max-w-4xl mx-auto space-y-5 overflow-hidden"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <AnimatePresence mode="wait" initial={false}>
              {currentVoice && (
                <motion.article
                  key={currentVoice.id}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0.96 }
                      : { opacity: 0, x: direction > 0 ? 22 : -22 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0.96 }
                      : { opacity: 0, x: direction > 0 ? -22 : 22 }
                  }
                  transition={{ duration: prefersReducedMotion ? 0.05 : 0.22, ease: 'easeOut' }}
                  className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-center"
                >
                  <div className="md:col-span-4 flex justify-center md:justify-start">
                    {currentVoice.photoUrl?.trim() ? (
                      <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border border-slate-200 bg-[#F3F5F7] shrink-0">
                        <SafeImage
                          src={currentVoice.photoUrl}
                          alt={`${currentVoice.fullName} — ${pickText(
                            currentVoice.designation,
                            currentVoice.designationHi
                          )}`}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl border border-slate-200 bg-[#14213D] text-white flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <span className="font-heading text-3xl font-bold tracking-wider">
                          {computeInitials(currentVoice.fullName)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-8 space-y-4">
                    <Quote className="w-7 h-7 text-[#D71920]" aria-hidden="true" />
                    <blockquote className="text-base sm:text-xl text-[#14213D] leading-relaxed font-medium">
                      “{pickText(currentVoice.quote, currentVoice.quoteHi)}”
                    </blockquote>
                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-heading text-base font-bold text-[#14213D]">
                        {currentVoice.fullName}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-[#D71920] mt-0.5">
                        {pickText(currentVoice.designation, currentVoice.designationHi)}
                        {currentVoice.contributorType ? ` · ${currentVoice.contributorType}` : ''}
                      </p>
                      {currentVoice.department && (
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          {pickText(currentVoice.department, currentVoice.departmentHi)}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.article>
              )}
            </AnimatePresence>

            {voices.length > 1 && (
              <div
                className="flex items-center justify-center gap-1"
                role="tablist"
                aria-label={t.home.voicesHeading}
              >
                {voices.map((voice, idx) => (
                  <button
                    key={voice.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === activeIdx}
                    aria-label={voice.fullName}
                    onClick={() => {
                      setDirection(idx >= activeIdx ? 1 : -1);
                      setActiveIdx(idx);
                    }}
                    className="p-1.5 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`block h-2.5 rounded-full transition-all duration-200 ${
                        idx === activeIdx
                          ? 'w-7 bg-[#D71920]'
                          : 'w-2.5 bg-[#14213D]/25 hover:bg-[#14213D]/55'
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </SectionReveal>
    </section>
  );
};
