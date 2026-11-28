import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import type { SiteContactInfo, SiteSettings } from '../types/nss';
import { buildCanonicalUrl, buildOrganizationJsonLd, resolveRouteSeo } from '../utils/seo';

interface SeoManagerProps {
  contact: SiteContactInfo;
  settings: SiteSettings;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyDocumentSeoOverrides(opts: {
  pathname: string;
  lang: 'en' | 'hi';
  title?: string;
  description?: string;
  image?: string;
}) {
  const origin = window.location.origin;
  const seo = resolveRouteSeo(opts.pathname, opts.lang, {
    title: opts.title,
    description: opts.description,
    image: opts.image,
  });
  const canonicalUrl = buildCanonicalUrl(origin, seo.canonicalPath);
  const absoluteImage = /^https?:\/\//i.test(seo.image)
    ? seo.image
    : `${origin}${seo.image.startsWith('/') ? '' : '/'}${seo.image}`;

  document.title = seo.title;
  upsertCanonicalLink(canonicalUrl);
  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('name', 'robots', seo.robots);
  upsertMetaTag('property', 'og:site_name', 'NSS GEC Godda');
  upsertMetaTag('property', 'og:title', seo.title);
  upsertMetaTag('property', 'og:description', seo.description);
  upsertMetaTag('property', 'og:type', seo.ogType);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:locale', opts.lang === 'hi' ? 'hi_IN' : 'en_IN');
  upsertMetaTag('property', 'og:image', absoluteImage);
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', seo.title);
  upsertMetaTag('name', 'twitter:description', seo.description);
  upsertMetaTag('name', 'twitter:image', absoluteImage);
}

export const SeoManager: React.FC<SeoManagerProps> = ({ contact, settings }) => {
  const { pathname } = useLocation();
  const { lang } = useI18n();

  useEffect(() => {
    applyDocumentSeoOverrides({ pathname, lang });
  }, [pathname, lang]);

  useEffect(() => {
    const jsonLd = buildOrganizationJsonLd(window.location.origin, contact, settings);
    let scriptEl = document.getElementById('nss-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'nss-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(jsonLd);
  }, [contact, settings]);

  return null;
};
