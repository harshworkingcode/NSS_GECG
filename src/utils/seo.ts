import type { Language, SiteContactInfo, SiteSettings } from '../types/nss';

export interface RouteSeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  ogType: 'website' | 'article';
  robots: 'index, follow' | 'noindex, nofollow';
  image: string;
}

export interface StaticRouteSeoEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  en: {
    title: string;
    description: string;
  };
  hi: {
    title: string;
    description: string;
  };
  ogType?: 'website' | 'article';
}

export const DEFAULT_OG_IMAGE_PATH = '/assets/aistudio/image_bccddb1c.png';

export const NOINDEX_ROUTES: ReadonlySet<string> = new Set([
  '/admin',
  '/admin/login',
  '/admin/dashboard',
  '/admin/forgot-password',
  '/volunteer',
  '/cart',
  '/checkout',
  '/orders',
]);

export const PUBLIC_INDEXABLE_ROUTES: readonly StaticRouteSeoEntry[] = [
  {
    path: '/',
    changefreq: 'weekly',
    priority: '1.0',
    en: {
      title: 'NSS GEC Godda — National Service Scheme, Jharkhand',
      description:
        'Official National Service Scheme unit at Government Engineering College Godda. Join student volunteers, explore community events, and verify certificates.',
    },
    hi: {
      title: 'एनएसएस जीईसी गोड्डा — राष्ट्रीय सेवा योजना, झारखंड',
      description:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा की आधिकारिक एनएसएस इकाई। स्वयंसेवक बनें, सामुदायिक कार्यक्रम देखें और प्रमाणपत्र सत्यापित करें।',
    },
  },
  {
    path: '/about',
    changefreq: 'monthly',
    priority: '0.85',
    en: {
      title: 'About NSS GEC Godda — Mission, Unit & Leadership',
      description:
        'Explore the National Service Scheme mission, motto Not Me But You, GEC Godda unit structure, objectives, and our official leadership directory.',
    },
    hi: {
      title: 'परिचय — एनएसएस जीईसी गोड्डा | लक्ष्य, इकाई एवं नेतृत्व',
      description:
        'राष्ट्रीय सेवा योजना के लक्ष्य, आदर्श वाक्य मैं नहीं बल्कि आप, जीईसी गोड्डा इकाई की संरचना, उद्देश्यों और नेतृत्व टीम के बारे में जानें।',
    },
  },
  {
    path: '/about-nss',
    changefreq: 'monthly',
    priority: '0.8',
    en: {
      title: 'About NSS — Motto, Vision & Mission | NSS GEC Godda',
      description:
        'Discover the National Service Scheme motto Not Me But You, history, Konark wheel emblem, vision, and student social responsibility goals at GEC Godda.',
    },
    hi: {
      title: 'एनएसएस परिचय — उद्देश्य, लक्ष्य एवं प्रतीक | एनएसएस जीईसी गोड्डा',
      description:
        'राष्ट्रीय सेवा योजना के आदर्श वाक्य स्वयं से पहले आप, इतिहास, कोणार्क चक्र प्रतीक और छात्र सामाजिक उत्तरदायित्व के बारे में जानें।',
    },
  },
  {
    path: '/about-unit',
    changefreq: 'monthly',
    priority: '0.8',
    en: {
      title: 'About Our Unit — GEC Godda | NSS Digital Platform',
      description:
        'Learn about the NSS Unit at Government Engineering College Godda, core community focus areas, objectives, and student leadership across Jharkhand.',
    },
    hi: {
      title: 'हमारी इकाई — जीईसी गोड्डा एनएसएस | आधिकारिक मंच',
      description:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा की एनएसएस इकाई, प्रमुख सामुदायिक सेवा क्षेत्रों, उद्देश्यों और छात्र नेतृत्व के विषय में विस्तृत जानकारी प्राप्त करें।',
    },
  },
  {
    path: '/team',
    changefreq: 'monthly',
    priority: '0.7',
    en: {
      title: 'Programme Officers & Student Team | NSS GEC Godda',
      description:
        'Meet the NSS Programme Coordinator, Faculty Programme Officers, student office bearers, and active volunteers leading community service at GEC Godda.',
    },
    hi: {
      title: 'कार्यक्रम अधिकारी एवं छात्र टीम | एनएसएस जीईसी गोड्डा',
      description:
        'जीईसी गोड्डा में सामुदायिक सेवा का नेतृत्व करने वाले एनएसएस समन्वयक, कार्यक्रम अधिकारियों, छात्र पदाधिकारियों और सक्रिय स्वयंसेवकों से मिलें।',
    },
  },
  {
    path: '/activities',
    changefreq: 'weekly',
    priority: '0.9',
    en: {
      title: 'NSS Activities & Community Drives | NSS GEC Godda',
      description:
        'Browse community service reports, plantation drives, blood donation camps, health awareness sessions, and rural literacy initiatives by NSS GEC Godda.',
    },
    hi: {
      title: 'एनएसएस गतिविधियाँ एवं सामुदायिक अभियान | जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा द्वारा आयोजित वृक्षारोपण, रक्तदान शिविर, स्वास्थ्य जागरूकता, स्वच्छता और ग्रामीण साक्षरता अभियानों की रिपोर्ट देखें।',
    },
  },
  {
    path: '/events',
    changefreq: 'weekly',
    priority: '0.9',
    en: {
      title: 'Upcoming Events & Camp Schedule | NSS GEC Godda',
      description:
        'Check upcoming and ongoing NSS GEC Godda events, special camping schedules, eligibility instructions, and volunteer event registration deadlines.',
    },
    hi: {
      title: 'आगामी कार्यक्रम एवं शिविर अनुसूची | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा के आगामी कार्यक्रमों, विशेष शिविर अनुसूची, पात्रता निर्देशों और स्वयंसेवक पंजीकरण की अंतिम तिथियों की जानकारी देखें।',
    },
  },
  {
    path: '/community',
    changefreq: 'weekly',
    priority: '0.85',
    en: {
      title: 'Community Engagement & Volunteer Hub | NSS GEC Godda',
      description:
        'Join NSS GEC Godda as a student volunteer, pledge for voluntary blood donation, and participate in rural outreach and youth service initiatives.',
    },
    hi: {
      title: 'समुदाय एवं स्वयंसेवक सहभागिता | एनएसएस जीईसी गोड्डा',
      description:
        'छात्र स्वयंसेवक के रूप में एनएसएस जीईसी गोड्डा से जुड़ें, स्वैच्छिक रक्तदान संकल्प दर्ज करें और सामुदायिक सेवा अभियानों में भाग लें।',
    },
  },
  {
    path: '/resources',
    changefreq: 'daily',
    priority: '0.85',
    en: {
      title: 'Resources — Notices, Blog, FAQs & Verify | NSS GEC Godda',
      description:
        'Access official NSS GEC Godda notices, circulars, institutional blog stories, volunteer FAQs, and online certificate verification tools in one place.',
    },
    hi: {
      title: 'संसाधन — सूचनाएँ, ब्लॉग, प्रश्न एवं सत्यापन | एनएसएस जीईसी गोड्डा',
      description:
        'एक ही स्थान पर एनएसएस जीईसी गोड्डा की आधिकारिक सूचनाएँ, परिपत्र, ब्लॉग लेख, सामान्य प्रश्न और ऑनलाइन प्रमाणपत्र सत्यापन सेवाएँ प्राप्त करें।',
    },
  },
  {
    path: '/blog',
    changefreq: 'weekly',
    priority: '0.8',
    en: {
      title: 'NSS Stories, Field Notes & Blog | NSS GEC Godda',
      description:
        'Read stories from special camps, youth social leadership reflections, campus sustainability highlights, and student voices from NSS GEC Godda.',
    },
    hi: {
      title: 'एनएसएस ब्लॉग एवं सेवा कथाएँ | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा के विशेष शिविरों, युवा नेतृत्व, परिसर हरियाली और सामुदायिक सेवा अनुभवों पर आधारित लेख एवं कहानियाँ पढ़ें।',
    },
  },
  {
    path: '/faqs',
    changefreq: 'monthly',
    priority: '0.7',
    en: {
      title: 'Frequently Asked Questions (FAQs) | NSS GEC Godda',
      description:
        'Find clear answers about NSS GEC Godda membership, volunteer registration, service hours, certificates, camps, and official unit merchandise orders.',
    },
    hi: {
      title: 'सामान्यतः पूछे जाने वाले प्रश्न (FAQ) | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा सदस्यता, पंजीकरण, सेवा घंटे, प्रमाणपत्र, शिविर और आधिकारिक मर्चेंडाइज ऑर्डर से संबंधित प्रश्नों के उत्तर प्राप्त करें।',
    },
  },
  {
    path: '/merchandise',
    changefreq: 'weekly',
    priority: '0.8',
    en: {
      title: 'Official NSS GEC Godda Merchandise Store | Shop',
      description:
        'Browse official NSS Government Engineering College Godda apparel, badges, and volunteer kits in INR with transparent stock and order tracking.',
    },
    hi: {
      title: 'आधिकारिक एनएसएस जीईसी गोड्डा स्टोर | मर्चेंडाइज',
      description:
        'एनएसएस राजकीय अभियंत्रण महाविद्यालय गोड्डा के आधिकारिक परिधान, बैज और स्वयंसेवक किट पारदर्शी स्टॉक एवं ऑर्डर ट्रैकिंग के साथ देखें।',
    },
  },
  {
    path: '/gallery',
    changefreq: 'weekly',
    priority: '0.7',
    en: {
      title: 'Photo & Video Gallery — Field Highlights | NSS GEC Godda',
      description:
        'Explore curated photo albums and documentary videos showcasing NSS GEC Godda student outreach, campus plantations, blood donation, and national days.',
    },
    hi: {
      title: 'फोटो एवं वीडियो गैलरी — सेवा झलकियाँ | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा के छात्रों की सामुदायिक सेवा, वृक्षारोपण, रक्तदान शिविर और राष्ट्रीय दिवस आयोजनों के फोटो एल्बम एवं वीडियो देखें।',
    },
  },
  {
    path: '/achievements',
    changefreq: 'monthly',
    priority: '0.7',
    en: {
      title: 'Unit Honours & Student Achievements | NSS GEC Godda',
      description:
        'Read about state, university, and institutional honours, NSS volunteer awards, and community impact recognitions earned by NSS GEC Godda.',
    },
    hi: {
      title: 'इकाई सम्मान एवं छात्र उपलब्धियाँ | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा तथा सक्रिय स्वयंसेवकों द्वारा प्राप्त राज्य, विश्वविद्यालय और संस्थान स्तरीय सम्मानों एवं उपलब्धियों के बारे में पढ़ें।',
    },
  },
  {
    path: '/notices',
    changefreq: 'daily',
    priority: '0.8',
    en: {
      title: 'Official Notices & Circulars | NSS GEC Godda',
      description:
        'Stay updated with official NSS GEC Godda circulars, pinned announcements, camp reporting instructions, and downloadable institutional PDFs.',
    },
    hi: {
      title: 'आधिकारिक सूचनाएँ एवं परिपत्र | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा के आधिकारिक परिपत्रों, महत्वपूर्ण सूचनाओं, शिविर निर्देशों और डाउनलोड योग्य पीडीएफ दस्तावेजों से अद्यतन रहें।',
    },
  },
  {
    path: '/blood-donation',
    changefreq: 'monthly',
    priority: '0.8',
    en: {
      title: 'Blood Donation Cell & Donor Pledge | NSS GEC Godda',
      description:
        'Support voluntary blood donation at GEC Godda. View upcoming blood camps, eligibility guidelines, and submit a confidential student donor pledge.',
    },
    hi: {
      title: 'रक्तदान प्रकोष्ठ एवं रक्तदाता संकल्प | एनएसएस जीईसी गोड्डा',
      description:
        'जीईसी गोड्डा में स्वैच्छिक रक्तदान को बढ़ावा दें। आगामी रक्तदान शिविर, पात्रता दिशानिर्देश देखें और गोपनीय रक्तदाता संकल्प दर्ज करें।',
    },
  },
  {
    path: '/certificate-verify',
    changefreq: 'monthly',
    priority: '0.8',
    en: {
      title: 'Certificate Verification Portal | NSS GEC Godda',
      description:
        'Verify the authenticity of official NSS GEC Godda volunteer, special camp, and event certificates online using the unique certificate identifier.',
    },
    hi: {
      title: 'प्रमाणपत्र सत्यापन पोर्टल | एनएसएस जीईसी गोड्डा',
      description:
        'विशिष्ट प्रमाणपत्र आईडी का उपयोग करके एनएसएस जीईसी गोड्डा द्वारा जारी स्वयंसेवक, विशेष शिविर एवं कार्यक्रम प्रमाणपत्रों की सत्यता जांचें।',
    },
  },
  {
    path: '/register',
    changefreq: 'weekly',
    priority: '0.9',
    en: {
      title: 'Volunteer Registration & Status | NSS GEC Godda',
      description:
        'Apply to become an NSS GEC Godda volunteer online or track your submitted volunteer application status with your unique reference number.',
    },
    hi: {
      title: 'स्वयंसेवक पंजीकरण एवं आवेदन स्थिति | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा के स्वयंसेवक बनने हेतु ऑनलाइन आवेदन करें या अपनी संदर्भ संख्या से पंजीकरण आवेदन की वर्तमान स्थिति जांचें।',
    },
  },
  {
    path: '/contact',
    changefreq: 'monthly',
    priority: '0.7',
    en: {
      title: 'Contact & Campus Location Map | NSS GEC Godda',
      description:
        'Contact the NSS Unit at Government Engineering College Godda, Jharkhand. Find campus coordinates, office hours, and submit institutional enquiries.',
    },
    hi: {
      title: 'संपर्क एवं परिसर मानचित्र | एनएसएस जीईसी गोड्डा',
      description:
        'राजकीय अभियंत्रण महाविद्यालय गोड्डा, झारखंड की एनएसएस इकाई से संपर्क करें। परिसर का पता, कार्यालय समय देखें और संदेश भेजें।',
    },
  },
  {
    path: '/privacy',
    changefreq: 'monthly',
    priority: '0.4',
    en: {
      title: 'Privacy Policy & Data Protection | NSS GEC Godda',
      description:
        'Review how NSS GEC Godda collects, safeguards, and limits public exposure of volunteer, blood donor, and enquiry records on our platform.',
    },
    hi: {
      title: 'गोपनीयता नीति एवं डेटा सुरक्षा | एनएसएस जीईसी गोड्डा',
      description:
        'जानें कि एनएसएस जीईसी गोड्डा मंच स्वयंसेवकों, रक्तदाताओं और संपर्क आवेदनों के व्यक्तिगत डेटा की सुरक्षा और गोपनीयता कैसे सुनिश्चित करता है।',
    },
  },
  {
    path: '/terms',
    changefreq: 'monthly',
    priority: '0.4',
    en: {
      title: 'Terms & Conditions of Service | NSS GEC Godda',
      description:
        'Read the official terms and conditions governing student volunteer participation, digital portal access, and certificate issuance at NSS GEC Godda.',
    },
    hi: {
      title: 'सेवा की नियम एवं शर्तें | एनएसएस जीईसी गोड्डा',
      description:
        'एनएसएस जीईसी गोड्डा डिजिटल पोर्टल के उपयोग, छात्र स्वयंसेवक सहभागिता और प्रमाणपत्र जारी करने संबंधी आधिकारिक नियम एवं शर्तें पढ़ें।',
    },
  },
];

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0].trim();
  if (!clean || clean === '/') return '/';
  return clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

export function normalizeBaseUrl(rawUrl?: string): string {
  const fallback = 'https://nss-gec-godda.example.edu.in';
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

export function buildCanonicalUrl(baseUrl: string, pathname: string): string {
  const origin = normalizeBaseUrl(baseUrl);
  const path = normalizePathname(pathname);
  return path === '/' ? `${origin}/` : `${origin}${path}`;
}

export function resolveRouteSeo(
  pathname: string,
  lang: Language,
  overrides?: {
    title?: string;
    description?: string;
    image?: string;
  }
): RouteSeoMetadata {
  const normalizedPath = normalizePathname(pathname);

  if (NOINDEX_ROUTES.has(normalizedPath)) {
    const restrictedTitles: Record<string, { title: string; description: string }> = {
      '/admin': {
        title: 'Admin Dashboard — Staff Portal | NSS GEC Godda',
        description: 'Restricted administrative console for authorized NSS GEC Godda Programme Officers and staff coordinators.',
      },
      '/admin/dashboard': {
        title: 'Admin Dashboard — Staff Portal | NSS GEC Godda',
        description: 'Restricted administrative console for authorized NSS GEC Godda Programme Officers and staff coordinators.',
      },
      '/admin/login': {
        title: 'Admin Sign In — Staff Access | NSS GEC Godda',
        description: 'Authorized sign-in portal for NSS GEC Godda Super Admins, Administrators, and Programme Officers.',
      },
      '/admin/forgot-password': {
        title: 'Reset Admin Password | NSS GEC Godda',
        description: 'Password recovery page for authorized NSS GEC Godda administrators.',
      },
      '/cart': {
        title: 'Shopping Cart — NSS Merchandise | NSS GEC Godda',
        description: 'Review selected official NSS GEC Godda merchandise items before checkout.',
      },
      '/checkout': {
        title: 'Checkout — Official NSS Store | NSS GEC Godda',
        description: 'Complete shipping address and payment verification for your official NSS GEC Godda order.',
      },
      '/orders': {
        title: 'Track Merchandise Order | NSS GEC Godda',
        description: 'Track official NSS GEC Godda merchandise order fulfillment and payment status.',
      },
    };
    const meta = restrictedTitles[normalizedPath] || {
      title: 'Volunteer Portal — Member Workspace | NSS GEC Godda',
      description: 'Authenticated volunteer portal for logging service hours, tracking event attendance, and accessing NSS certificates.',
    };
    return {
      title: meta.title,
      description: meta.description,
      canonicalPath: normalizedPath,
      ogType: 'website',
      robots: 'noindex, nofollow',
      image: DEFAULT_OG_IMAGE_PATH,
    };
  }

  if (normalizedPath.startsWith('/activities/') && normalizedPath.length > '/activities/'.length) {
    const cleanTitle = overrides?.title?.trim();
    const cleanDesc = overrides?.description?.trim();
    return {
      title: cleanTitle ? `${cleanTitle} | NSS GEC Godda` : 'Activity Report | NSS GEC Godda',
      description:
        cleanDesc && cleanDesc.length >= 20
          ? cleanDesc.slice(0, 160)
          : 'Detailed community service activity report, attendance summary, and field highlights from NSS Government Engineering College Godda.',
      canonicalPath: normalizedPath,
      ogType: 'article',
      robots: 'index, follow',
      image: overrides?.image?.trim() || DEFAULT_OG_IMAGE_PATH,
    };
  }

  if (normalizedPath.startsWith('/blog/') && normalizedPath.length > '/blog/'.length) {
    const cleanTitle = overrides?.title?.trim();
    const cleanDesc = overrides?.description?.trim();
    return {
      title: cleanTitle ? `${cleanTitle} | NSS GEC Godda Blog` : 'NSS Field Story | NSS GEC Godda',
      description:
        cleanDesc && cleanDesc.length >= 20
          ? cleanDesc.slice(0, 160)
          : 'Editorial field story and youth community leadership insights from NSS Government Engineering College Godda.',
      canonicalPath: normalizedPath,
      ogType: 'article',
      robots: 'index, follow',
      image: overrides?.image?.trim() || DEFAULT_OG_IMAGE_PATH,
    };
  }

  if (normalizedPath.startsWith('/merchandise/') && normalizedPath.length > '/merchandise/'.length) {
    const cleanTitle = overrides?.title?.trim();
    const cleanDesc = overrides?.description?.trim();
    return {
      title: cleanTitle ? `${cleanTitle} | NSS GEC Godda Store` : 'NSS Merchandise | NSS GEC Godda',
      description:
        cleanDesc && cleanDesc.length >= 20
          ? cleanDesc.slice(0, 160)
          : 'Official NSS GEC Godda institutional apparel and volunteer gear with transparent pricing and stock.',
      canonicalPath: normalizedPath,
      ogType: 'website',
      robots: 'index, follow',
      image: overrides?.image?.trim() || DEFAULT_OG_IMAGE_PATH,
    };
  }

  const matched = PUBLIC_INDEXABLE_ROUTES.find((entry) => entry.path === normalizedPath) || PUBLIC_INDEXABLE_ROUTES[0];
  const localized = lang === 'hi' ? matched.hi : matched.en;

  return {
    title: overrides?.title?.trim() || localized.title,
    description: overrides?.description?.trim() || localized.description,
    canonicalPath: matched.path,
    ogType: matched.ogType || 'website',
    robots: 'index, follow',
    image: overrides?.image?.trim() || DEFAULT_OG_IMAGE_PATH,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(baseUrl: string, lastmod?: string): string {
  const safeBase = normalizeBaseUrl(baseUrl);
  const effectiveDate = lastmod || new Date().toISOString().slice(0, 10);

  const urlNodes = PUBLIC_INDEXABLE_ROUTES.map((route) => {
    const loc = buildCanonicalUrl(safeBase, route.path);
    return [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(effectiveDate)}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlNodes,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl: string): string {
  const safeBase = normalizeBaseUrl(baseUrl);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /volunteer',
    'Disallow: /api/',
    '',
    `Sitemap: ${safeBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildOrganizationJsonLd(
  baseUrl: string,
  contact: SiteContactInfo,
  settings: SiteSettings
): Record<string, unknown> {
  const safeBase = normalizeBaseUrl(baseUrl);
  const sameAs = Object.values(contact.socialLinks || {}).filter(
    (link) => typeof link === 'string' && /^https?:\/\//i.test(link.trim())
  );

  const logoCandidate = settings.officialLogoUrl?.trim() || DEFAULT_OG_IMAGE_PATH;
  const absoluteLogo = /^https?:\/\//i.test(logoCandidate)
    ? logoCandidate
    : `${safeBase}${logoCandidate.startsWith('/') ? '' : '/'}${logoCandidate}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'NSS GEC Godda — National Service Scheme',
    alternateName: 'NSS Unit, Government Engineering College Godda',
    slogan: 'Not Me, But You — Empowering Youth, Serving Society',
    url: `${safeBase}/`,
    logo: absoluteLogo,
    email: contact.officialEmail || undefined,
    telephone: contact.contactPhone || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: contact.address,
      addressLocality: 'Godda',
      addressRegion: 'Jharkhand',
      addressCountry: 'IN',
    },
    parentOrganization: {
      '@type': 'CollegeOrUniversity',
      name: contact.institutionName || 'Government Engineering College Godda',
    },
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  };
}
