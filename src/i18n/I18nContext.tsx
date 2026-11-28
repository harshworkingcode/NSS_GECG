import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DICTIONARY, type TranslationDictionary } from './dictionary';
import type { Language } from '../types/nss';

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: TranslationDictionary;
  customTranslations: Record<string, { en?: string; hi?: string }>;
  setCustomTranslations: (map: Record<string, { en?: string; hi?: string }>) => void;
  pickText: (enText?: string | null, hiText?: string | null, fallback?: string) => string;
}

const STORAGE_KEY = 'nss_gecg_lang';

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [customTranslations, setCustomTranslations] = useState<Record<string, { en?: string; hi?: string }>>({});

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [lang]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'hi' : 'en'));

  const value = useMemo<I18nContextValue>(() => {
    const base = DICTIONARY[lang];
    const pickText = (enText?: string | null, hiText?: string | null, fallback = ''): string => {
      if (lang === 'hi' && hiText && hiText.trim().length > 0) return hiText;
      if (enText && enText.trim().length > 0) return enText;
      return fallback;
    };

    return {
      lang,
      setLang,
      toggleLang,
      t: base,
      customTranslations,
      setCustomTranslations,
      pickText,
    };
  }, [lang, customTranslations]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
