import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalUrl,
  buildOrganizationJsonLd,
  buildRobotsTxt,
  buildSitemapXml,
  NOINDEX_ROUTES,
  normalizeBaseUrl,
  PUBLIC_INDEXABLE_ROUTES,
  resolveRouteSeo,
} from './seo.ts';
import { DEFAULT_CONTACT_INFO, DEFAULT_SETTINGS } from '../firebase/services.ts';

test('PUBLIC_INDEXABLE_ROUTES have well-formed titles and descriptions in EN and HI', () => {
  assert.ok(PUBLIC_INDEXABLE_ROUTES.length >= 14);
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    assert.ok(route.path.startsWith('/'), `Path must start with /: ${route.path}`);
    assert.ok(!NOINDEX_ROUTES.has(route.path), `Public route should not be noindex: ${route.path}`);

    assert.ok(
      route.en.title.length >= 30 && route.en.title.length <= 65,
      `EN title out of range (${route.en.title.length}) for ${route.path}: ${route.en.title}`
    );
    assert.ok(
      route.en.description.length >= 110 && route.en.description.length <= 165,
      `EN description out of range (${route.en.description.length}) for ${route.path}`
    );

    assert.ok(route.hi.title.length >= 25, `HI title too short for ${route.path}`);
    assert.ok(route.hi.description.length >= 80, `HI description too short for ${route.path}`);
  }
});

test('resolveRouteSeo marks /admin, /superadmin and /my-hours as noindex, nofollow', () => {
  const adminSeo = resolveRouteSeo('/admin', 'en');
  assert.equal(adminSeo.robots, 'noindex, nofollow');
  assert.equal(adminSeo.canonicalPath, '/admin');

  const superadminSeo = resolveRouteSeo('/superadmin', 'en');
  assert.equal(superadminSeo.robots, 'noindex, nofollow');
  assert.equal(superadminSeo.canonicalPath, '/superadmin');

  const myHoursSeo = resolveRouteSeo('/my-hours', 'en');
  assert.equal(myHoursSeo.robots, 'noindex, nofollow');
  assert.equal(myHoursSeo.canonicalPath, '/my-hours');
});

test('resolveRouteSeo handles dynamic activity, blog, and merchandise detail pages plus checkout noindex', () => {
  const seo = resolveRouteSeo('/activities/act-2026-01/', 'en', {
    title: 'Mega Campus Plantation Drive',
    description:
      'Over 120 NSS GEC Godda student volunteers planted native saplings across the campus perimeter.',
  });
  assert.equal(seo.ogType, 'article');
  assert.equal(seo.robots, 'index, follow');
  assert.equal(seo.canonicalPath, '/activities/act-2026-01');
  assert.equal(seo.title, 'Mega Campus Plantation Drive | NSS GEC Godda');

  const blogSeo = resolveRouteSeo('/blog/rural-literacy-camp', 'en', {
    title: 'Rural Literacy Camp Highlights',
    description: 'Highlights from our 7-day special camp teaching foundational numeracy and digital skills in Godda.',
  });
  assert.equal(blogSeo.ogType, 'article');
  assert.equal(blogSeo.robots, 'index, follow');

  const checkoutSeo = resolveRouteSeo('/checkout', 'en');
  assert.equal(checkoutSeo.robots, 'noindex, nofollow');
});

test('buildCanonicalUrl and normalizeBaseUrl strip unsafe protocols and trailing slashes', () => {
  assert.equal(normalizeBaseUrl('javascript:alert(1)'), 'https://nss-gec-godda.example.edu.in');
  assert.equal(
    buildCanonicalUrl('https://nss.gecgodda.ac.in/some/path/', '/activities/'),
    'https://nss.gecgodda.ac.in/activities'
  );
  assert.equal(
    buildCanonicalUrl('https://nss.gecgodda.ac.in', '/'),
    'https://nss.gecgodda.ac.in/'
  );
});

test('buildSitemapXml emits valid XML for all public routes and omits restricted portals', () => {
  const xml = buildSitemapXml('https://nss.gecgodda.ac.in', '2026-11-27');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.includes('<loc>https://nss.gecgodda.ac.in/</loc>'));
  assert.ok(xml.includes('<loc>https://nss.gecgodda.ac.in/certificate-verify</loc>'));
  assert.ok(xml.includes('<lastmod>2026-11-27</lastmod>'));
  assert.ok(!xml.includes('/admin'));
  assert.ok(!xml.includes('/superadmin'));
  assert.ok(!xml.includes('/my-hours</loc>'));
  assert.ok(!xml.includes('/api/'));
});

test('buildRobotsTxt disallows private consoles/API and declares Sitemap', () => {
  const robots = buildRobotsTxt('https://nss.gecgodda.ac.in');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Disallow: \/superadmin/);
  assert.match(robots, /Disallow: \/my-hours/);
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Sitemap: https:\/\/nss\.gecgodda\.ac\.in\/sitemap\.xml/);
});

test('buildOrganizationJsonLd constructs valid EducationalOrganization structured data', () => {
  const jsonLd = buildOrganizationJsonLd(
    'https://nss.gecgodda.ac.in',
    DEFAULT_CONTACT_INFO,
    DEFAULT_SETTINGS
  );
  assert.equal(jsonLd['@context'], 'https://schema.org');
  assert.equal(jsonLd['@type'], 'EducationalOrganization');
  assert.equal(jsonLd.url, 'https://nss.gecgodda.ac.in/');
  assert.ok(String(jsonLd.logo).startsWith('https://nss.gecgodda.ac.in/'));
});
