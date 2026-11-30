import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

export const SectionReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.32, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  suffix?: string;
  className?: string;
}> = ({ value, suffix = '', className = '' }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    if (prefersReduced || !inView) {
      setDisplayValue(value);
      return;
    }

    const target = Math.max(0, Math.round(value));
    if (target === 0) {
      setDisplayValue(0);
      return;
    }

    let frameId = 0;
    const duration = 550;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, inView, prefersReduced]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {displayValue.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
};

export const AccordionItem: React.FC<{
  id: string;
  question: string;
  answer: string;
  category?: string;
  open: boolean;
  onToggle: () => void;
}> = ({ id, question, answer, category, open, onToggle }) => {
  return (
    <div className="border-b border-slate-200 last:border-b-0">
      <button
        type="button"
        id={`faq-trigger-${id}`}
        aria-expanded={open}
        aria-controls={`faq-panel-${id}`}
        onClick={onToggle}
        className="w-full py-5 px-5 flex items-start justify-between gap-4 text-left hover:bg-[#F3F5F7]/70 transition-colors"
      >
        <div className="space-y-1">
          {category && (
            <span className="block text-xs font-medium text-[#D71920]">{category}</span>
          )}
          <span className="block font-heading text-base font-semibold text-[#14213D]">
            {question}
          </span>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-[#6B7280] shrink-0 mt-1 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#D71920]' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          id={`faq-panel-${id}`}
          role="region"
          aria-labelledby={`faq-trigger-${id}`}
          className="px-5 pb-5 text-sm text-[#252525] leading-relaxed whitespace-pre-line"
        >
          {answer}
        </div>
      )}
    </div>
  );
};
