// server.ts
import crypto3 from "crypto";
import express from "express";
import fs2 from "fs";
import os from "os";
import path2 from "path";
import { fileURLToPath } from "url";
import { gzipSync } from "zlib";

// src/utils/security.ts
var RATE_LIMIT_POLICIES = {
  blood_donor: { maxRequests: 5, windowMs: 15 * 60 * 1e3 },
  contact: { maxRequests: 5, windowMs: 15 * 60 * 1e3 },
  verify_certificate: { maxRequests: 25, windowMs: 5 * 60 * 1e3 },
  admin_login: { maxRequests: 12, windowMs: 15 * 60 * 1e3 },
  admin_password_reset: { maxRequests: 5, windowMs: 15 * 60 * 1e3 },
  merchandise_order: { maxRequests: 10, windowMs: 15 * 60 * 1e3 },
  track_order: { maxRequests: 25, windowMs: 5 * 60 * 1e3 },
  hours_action: { maxRequests: 40, windowMs: 15 * 60 * 1e3 },
  lookup_hours: { maxRequests: 25, windowMs: 5 * 60 * 1e3 }
};
var SlidingWindowRateLimiter = class {
  constructor() {
    this.buckets = /* @__PURE__ */ new Map();
  }
  checkAndRecord(key, maxRequests, windowMs, nowMs = Date.now()) {
    const cutoff = nowMs - windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length >= maxRequests) {
      this.buckets.set(key, active);
      const oldestActive = active[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestActive + windowMs - nowMs) / 1e3));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds
      };
    }
    active.push(nowMs);
    this.buckets.set(key, active);
    if (this.buckets.size > 5e3) {
      for (const [bucketKey, timestamps] of this.buckets.entries()) {
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
          this.buckets.delete(bucketKey);
        }
      }
    }
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - active.length),
      retryAfterSeconds: 0
    };
  }
  reset() {
    this.buckets.clear();
  }
};
function evaluateSpamSubmission(input) {
  if (typeof input.honeypot === "string" && input.honeypot.trim().length > 0) {
    return {
      ok: false,
      reason: "Automated submission blocked."
    };
  }
  const minDwell = input.minDwellMs ?? 1500;
  const now = input.nowMs ?? Date.now();
  if (typeof input.formLoadedAt === "number" && Number.isFinite(input.formLoadedAt)) {
    const elapsed = now - input.formLoadedAt;
    if (elapsed >= 0 && elapsed < minDwell) {
      return {
        ok: false,
        reason: "Please take a moment to review the form before submitting."
      };
    }
  }
  return { ok: true };
}

// src/utils/seo.ts
var PUBLIC_INDEXABLE_ROUTES = [
  {
    path: "/",
    changefreq: "weekly",
    priority: "1.0",
    en: {
      title: "NSS GEC Godda \u2014 National Service Scheme, Jharkhand",
      description: "Official National Service Scheme unit at Government Engineering College Godda. Explore community events, activities, and verify certificates."
    },
    hi: {
      title: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u2014 \u0930\u093E\u0937\u094D\u091F\u094D\u0930\u0940\u092F \u0938\u0947\u0935\u093E \u092F\u094B\u091C\u0928\u093E, \u091D\u093E\u0930\u0916\u0902\u0921",
      description: "\u0930\u093E\u091C\u0915\u0940\u092F \u0905\u092D\u093F\u092F\u0902\u0924\u094D\u0930\u0923 \u092E\u0939\u093E\u0935\u093F\u0926\u094D\u092F\u093E\u0932\u092F \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0940 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u090F\u0928\u090F\u0938\u090F\u0938 \u0907\u0915\u093E\u0908\u0964 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E, \u0917\u0924\u093F\u0935\u093F\u0927\u093F\u092F\u093E\u0901 \u0926\u0947\u0916\u0947\u0902 \u0914\u0930 \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930 \u0938\u0924\u094D\u092F\u093E\u092A\u093F\u0924 \u0915\u0930\u0947\u0902\u0964"
    }
  },
  {
    path: "/about",
    changefreq: "monthly",
    priority: "0.85",
    en: {
      title: "About NSS GEC Godda \u2014 Mission, Unit & Leadership",
      description: "Explore the National Service Scheme mission, motto Not Me But You, GEC Godda unit structure, objectives, and our official leadership directory."
    },
    hi: {
      title: "\u092A\u0930\u093F\u091A\u092F \u2014 \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E | \u0932\u0915\u094D\u0937\u094D\u092F, \u0907\u0915\u093E\u0908 \u090F\u0935\u0902 \u0928\u0947\u0924\u0943\u0924\u094D\u0935",
      description: "\u0930\u093E\u0937\u094D\u091F\u094D\u0930\u0940\u092F \u0938\u0947\u0935\u093E \u092F\u094B\u091C\u0928\u093E \u0915\u0947 \u0932\u0915\u094D\u0937\u094D\u092F, \u0906\u0926\u0930\u094D\u0936 \u0935\u093E\u0915\u094D\u092F \u092E\u0948\u0902 \u0928\u0939\u0940\u0902 \u092C\u0932\u094D\u0915\u093F \u0906\u092A, \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0907\u0915\u093E\u0908 \u0915\u0940 \u0938\u0902\u0930\u091A\u0928\u093E, \u0909\u0926\u094D\u0926\u0947\u0936\u094D\u092F\u094B\u0902 \u0914\u0930 \u0928\u0947\u0924\u0943\u0924\u094D\u0935 \u091F\u0940\u092E \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u091C\u093E\u0928\u0947\u0902\u0964"
    }
  },
  {
    path: "/about-nss",
    changefreq: "monthly",
    priority: "0.8",
    en: {
      title: "About NSS \u2014 Motto, Vision & Mission | NSS GEC Godda",
      description: "Discover the National Service Scheme motto Not Me But You, history, Konark wheel emblem, vision, and student social responsibility goals at GEC Godda."
    },
    hi: {
      title: "\u090F\u0928\u090F\u0938\u090F\u0938 \u092A\u0930\u093F\u091A\u092F \u2014 \u0909\u0926\u094D\u0926\u0947\u0936\u094D\u092F, \u0932\u0915\u094D\u0937\u094D\u092F \u090F\u0935\u0902 \u092A\u094D\u0930\u0924\u0940\u0915 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u0930\u093E\u0937\u094D\u091F\u094D\u0930\u0940\u092F \u0938\u0947\u0935\u093E \u092F\u094B\u091C\u0928\u093E \u0915\u0947 \u0906\u0926\u0930\u094D\u0936 \u0935\u093E\u0915\u094D\u092F \u0938\u094D\u0935\u092F\u0902 \u0938\u0947 \u092A\u0939\u0932\u0947 \u0906\u092A, \u0907\u0924\u093F\u0939\u093E\u0938, \u0915\u094B\u0923\u093E\u0930\u094D\u0915 \u091A\u0915\u094D\u0930 \u092A\u094D\u0930\u0924\u0940\u0915 \u0914\u0930 \u091B\u093E\u0924\u094D\u0930 \u0938\u093E\u092E\u093E\u091C\u093F\u0915 \u0909\u0924\u094D\u0924\u0930\u0926\u093E\u092F\u093F\u0924\u094D\u0935 \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u091C\u093E\u0928\u0947\u0902\u0964"
    }
  },
  {
    path: "/about-unit",
    changefreq: "monthly",
    priority: "0.8",
    en: {
      title: "About Our Unit \u2014 GEC Godda | NSS Digital Platform",
      description: "Learn about the NSS Unit at Government Engineering College Godda, core community focus areas, objectives, and student leadership across Jharkhand."
    },
    hi: {
      title: "\u0939\u092E\u093E\u0930\u0940 \u0907\u0915\u093E\u0908 \u2014 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u090F\u0928\u090F\u0938\u090F\u0938 | \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u092E\u0902\u091A",
      description: "\u0930\u093E\u091C\u0915\u0940\u092F \u0905\u092D\u093F\u092F\u0902\u0924\u094D\u0930\u0923 \u092E\u0939\u093E\u0935\u093F\u0926\u094D\u092F\u093E\u0932\u092F \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0940 \u090F\u0928\u090F\u0938\u090F\u0938 \u0907\u0915\u093E\u0908, \u092A\u094D\u0930\u092E\u0941\u0916 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0938\u0947\u0935\u093E \u0915\u094D\u0937\u0947\u0924\u094D\u0930\u094B\u0902, \u0909\u0926\u094D\u0926\u0947\u0936\u094D\u092F\u094B\u0902 \u0914\u0930 \u091B\u093E\u0924\u094D\u0930 \u0928\u0947\u0924\u0943\u0924\u094D\u0935 \u0915\u0947 \u0935\u093F\u0937\u092F \u092E\u0947\u0902 \u0935\u093F\u0938\u094D\u0924\u0943\u0924 \u091C\u093E\u0928\u0915\u093E\u0930\u0940 \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0915\u0930\u0947\u0902\u0964"
    }
  },
  {
    path: "/team",
    changefreq: "monthly",
    priority: "0.7",
    en: {
      title: "Programme Officers & Student Team | NSS GEC Godda",
      description: "Meet the NSS Programme Coordinator, Faculty Programme Officers, student office bearers, and active volunteers leading community service at GEC Godda."
    },
    hi: {
      title: "\u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E \u0905\u0927\u093F\u0915\u093E\u0930\u0940 \u090F\u0935\u0902 \u091B\u093E\u0924\u094D\u0930 \u091F\u0940\u092E | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u092E\u0947\u0902 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0938\u0947\u0935\u093E \u0915\u093E \u0928\u0947\u0924\u0943\u0924\u094D\u0935 \u0915\u0930\u0928\u0947 \u0935\u093E\u0932\u0947 \u090F\u0928\u090F\u0938\u090F\u0938 \u0938\u092E\u0928\u094D\u0935\u092F\u0915, \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E \u0905\u0927\u093F\u0915\u093E\u0930\u093F\u092F\u094B\u0902, \u091B\u093E\u0924\u094D\u0930 \u092A\u0926\u093E\u0927\u093F\u0915\u093E\u0930\u093F\u092F\u094B\u0902 \u0914\u0930 \u0938\u0915\u094D\u0930\u093F\u092F \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915\u094B\u0902 \u0938\u0947 \u092E\u093F\u0932\u0947\u0902\u0964"
    }
  },
  {
    path: "/activities",
    changefreq: "weekly",
    priority: "0.9",
    en: {
      title: "NSS Activities & Community Drives | NSS GEC Godda",
      description: "Browse community service reports, plantation drives, blood donation camps, health awareness sessions, and rural literacy initiatives by NSS GEC Godda."
    },
    hi: {
      title: "\u090F\u0928\u090F\u0938\u090F\u0938 \u0917\u0924\u093F\u0935\u093F\u0927\u093F\u092F\u093E\u0901 \u090F\u0935\u0902 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0905\u092D\u093F\u092F\u093E\u0928 | \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0926\u094D\u0935\u093E\u0930\u093E \u0906\u092F\u094B\u091C\u093F\u0924 \u0935\u0943\u0915\u094D\u0937\u093E\u0930\u094B\u092A\u0923, \u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u0936\u093F\u0935\u093F\u0930, \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u091C\u093E\u0917\u0930\u0942\u0915\u0924\u093E, \u0938\u094D\u0935\u091A\u094D\u091B\u0924\u093E \u0914\u0930 \u0917\u094D\u0930\u093E\u092E\u0940\u0923 \u0938\u093E\u0915\u094D\u0937\u0930\u0924\u093E \u0905\u092D\u093F\u092F\u093E\u0928\u094B\u0902 \u0915\u0940 \u0930\u093F\u092A\u094B\u0930\u094D\u091F \u0926\u0947\u0916\u0947\u0902\u0964"
    }
  },
  {
    path: "/events",
    changefreq: "weekly",
    priority: "0.9",
    en: {
      title: "Upcoming Events & Camp Schedule | NSS GEC Godda",
      description: "Check upcoming and ongoing NSS GEC Godda events, special camping schedules, eligibility instructions, and volunteer event registration deadlines."
    },
    hi: {
      title: "\u0906\u0917\u093E\u092E\u0940 \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E \u090F\u0935\u0902 \u0936\u093F\u0935\u093F\u0930 \u0905\u0928\u0941\u0938\u0942\u091A\u0940 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u0906\u0917\u093E\u092E\u0940 \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E\u094B\u0902, \u0935\u093F\u0936\u0947\u0937 \u0936\u093F\u0935\u093F\u0930 \u0905\u0928\u0941\u0938\u0942\u091A\u0940, \u092A\u093E\u0924\u094D\u0930\u0924\u093E \u0928\u093F\u0930\u094D\u0926\u0947\u0936\u094B\u0902 \u0914\u0930 \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915 \u092A\u0902\u091C\u0940\u0915\u0930\u0923 \u0915\u0940 \u0905\u0902\u0924\u093F\u092E \u0924\u093F\u0925\u093F\u092F\u094B\u0902 \u0915\u0940 \u091C\u093E\u0928\u0915\u093E\u0930\u0940 \u0926\u0947\u0916\u0947\u0902\u0964"
    }
  },
  {
    path: "/community",
    changefreq: "weekly",
    priority: "0.85",
    en: {
      title: "Community Engagement & Outreach Hub | NSS GEC Godda",
      description: "Explore NSS GEC Godda community events, pledge for voluntary blood donation, and participate in rural outreach and youth service initiatives."
    },
    hi: {
      title: "\u0938\u092E\u0941\u0926\u093E\u092F \u090F\u0935\u0902 \u0938\u0947\u0935\u093E \u0938\u0939\u092D\u093E\u0917\u093F\u0924\u093E | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E \u0926\u0947\u0916\u0947\u0902, \u0938\u094D\u0935\u0948\u091A\u094D\u091B\u093F\u0915 \u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u0938\u0902\u0915\u0932\u094D\u092A \u0926\u0930\u094D\u091C \u0915\u0930\u0947\u0902 \u0914\u0930 \u0938\u0947\u0935\u093E \u0905\u092D\u093F\u092F\u093E\u0928\u094B\u0902 \u0938\u0947 \u091C\u0941\u0921\u093C\u0947\u0902\u0964"
    }
  },
  {
    path: "/resources",
    changefreq: "daily",
    priority: "0.85",
    en: {
      title: "Resources \u2014 Notices, Blog, FAQs & Verify | NSS GEC Godda",
      description: "Access official NSS GEC Godda notices, circulars, institutional blog stories, volunteer FAQs, and online certificate verification tools in one place."
    },
    hi: {
      title: "\u0938\u0902\u0938\u093E\u0927\u0928 \u2014 \u0938\u0942\u091A\u0928\u093E\u090F\u0901, \u092C\u094D\u0932\u0949\u0917, \u092A\u094D\u0930\u0936\u094D\u0928 \u090F\u0935\u0902 \u0938\u0924\u094D\u092F\u093E\u092A\u0928 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0915 \u0939\u0940 \u0938\u094D\u0925\u093E\u0928 \u092A\u0930 \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0940 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u0938\u0942\u091A\u0928\u093E\u090F\u0901, \u092A\u0930\u093F\u092A\u0924\u094D\u0930, \u092C\u094D\u0932\u0949\u0917 \u0932\u0947\u0916, \u0938\u093E\u092E\u093E\u0928\u094D\u092F \u092A\u094D\u0930\u0936\u094D\u0928 \u0914\u0930 \u0911\u0928\u0932\u093E\u0907\u0928 \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930 \u0938\u0924\u094D\u092F\u093E\u092A\u0928 \u0938\u0947\u0935\u093E\u090F\u0901 \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0915\u0930\u0947\u0902\u0964"
    }
  },
  {
    path: "/blog",
    changefreq: "weekly",
    priority: "0.8",
    en: {
      title: "NSS Stories, Field Notes & Blog | NSS GEC Godda",
      description: "Read stories from special camps, youth social leadership reflections, campus sustainability highlights, and student voices from NSS GEC Godda."
    },
    hi: {
      title: "\u090F\u0928\u090F\u0938\u090F\u0938 \u092C\u094D\u0932\u0949\u0917 \u090F\u0935\u0902 \u0938\u0947\u0935\u093E \u0915\u0925\u093E\u090F\u0901 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u0935\u093F\u0936\u0947\u0937 \u0936\u093F\u0935\u093F\u0930\u094B\u0902, \u092F\u0941\u0935\u093E \u0928\u0947\u0924\u0943\u0924\u094D\u0935, \u092A\u0930\u093F\u0938\u0930 \u0939\u0930\u093F\u092F\u093E\u0932\u0940 \u0914\u0930 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0938\u0947\u0935\u093E \u0905\u0928\u0941\u092D\u0935\u094B\u0902 \u092A\u0930 \u0906\u0927\u093E\u0930\u093F\u0924 \u0932\u0947\u0916 \u090F\u0935\u0902 \u0915\u0939\u093E\u0928\u093F\u092F\u093E\u0901 \u092A\u0922\u093C\u0947\u0902\u0964"
    }
  },
  {
    path: "/faqs",
    changefreq: "monthly",
    priority: "0.7",
    en: {
      title: "Frequently Asked Questions (FAQs) | NSS GEC Godda",
      description: "Find clear answers about NSS GEC Godda volunteer membership, service hours, official certificates, special camps, and unit merchandise orders."
    },
    hi: {
      title: "\u0938\u093E\u092E\u093E\u0928\u094D\u092F\u0924\u0903 \u092A\u0942\u091B\u0947 \u091C\u093E\u0928\u0947 \u0935\u093E\u0932\u0947 \u092A\u094D\u0930\u0936\u094D\u0928 (FAQ) | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0938\u0926\u0938\u094D\u092F\u0924\u093E, \u0938\u0947\u0935\u093E \u0918\u0902\u091F\u0947, \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930, \u0936\u093F\u0935\u093F\u0930 \u0914\u0930 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u092E\u0930\u094D\u091A\u0947\u0902\u0921\u093E\u0907\u091C \u0911\u0930\u094D\u0921\u0930 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u092A\u094D\u0930\u0936\u094D\u0928\u094B\u0902 \u0915\u0947 \u0909\u0924\u094D\u0924\u0930 \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0915\u0930\u0947\u0902\u0964"
    }
  },
  {
    path: "/merchandise",
    changefreq: "weekly",
    priority: "0.8",
    en: {
      title: "Official NSS GEC Godda Merchandise Store | Shop",
      description: "Browse official NSS Government Engineering College Godda apparel, badges, and volunteer kits in INR with transparent stock and order tracking."
    },
    hi: {
      title: "\u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0938\u094D\u091F\u094B\u0930 | \u092E\u0930\u094D\u091A\u0947\u0902\u0921\u093E\u0907\u091C",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u0930\u093E\u091C\u0915\u0940\u092F \u0905\u092D\u093F\u092F\u0902\u0924\u094D\u0930\u0923 \u092E\u0939\u093E\u0935\u093F\u0926\u094D\u092F\u093E\u0932\u092F \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u092A\u0930\u093F\u0927\u093E\u0928, \u092C\u0948\u091C \u0914\u0930 \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915 \u0915\u093F\u091F \u092A\u093E\u0930\u0926\u0930\u094D\u0936\u0940 \u0938\u094D\u091F\u0949\u0915 \u090F\u0935\u0902 \u0911\u0930\u094D\u0921\u0930 \u091F\u094D\u0930\u0948\u0915\u093F\u0902\u0917 \u0915\u0947 \u0938\u093E\u0925 \u0926\u0947\u0916\u0947\u0902\u0964"
    }
  },
  {
    path: "/gallery",
    changefreq: "weekly",
    priority: "0.7",
    en: {
      title: "Photo & Video Gallery \u2014 Field Highlights | NSS GEC Godda",
      description: "Explore curated photo albums and documentary videos showcasing NSS GEC Godda student outreach, campus plantations, blood donation, and national days."
    },
    hi: {
      title: "\u092B\u094B\u091F\u094B \u090F\u0935\u0902 \u0935\u0940\u0921\u093F\u092F\u094B \u0917\u0948\u0932\u0930\u0940 \u2014 \u0938\u0947\u0935\u093E \u091D\u0932\u0915\u093F\u092F\u093E\u0901 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u091B\u093E\u0924\u094D\u0930\u094B\u0902 \u0915\u0940 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0938\u0947\u0935\u093E, \u0935\u0943\u0915\u094D\u0937\u093E\u0930\u094B\u092A\u0923, \u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u0936\u093F\u0935\u093F\u0930 \u0914\u0930 \u0930\u093E\u0937\u094D\u091F\u094D\u0930\u0940\u092F \u0926\u093F\u0935\u0938 \u0906\u092F\u094B\u091C\u0928\u094B\u0902 \u0915\u0947 \u092B\u094B\u091F\u094B \u090F\u0932\u094D\u092C\u092E \u090F\u0935\u0902 \u0935\u0940\u0921\u093F\u092F\u094B \u0926\u0947\u0916\u0947\u0902\u0964"
    }
  },
  {
    path: "/achievements",
    changefreq: "monthly",
    priority: "0.7",
    en: {
      title: "Unit Honours & Student Achievements | NSS GEC Godda",
      description: "Read about state, university, and institutional honours, NSS volunteer awards, and community impact recognitions earned by NSS GEC Godda."
    },
    hi: {
      title: "\u0907\u0915\u093E\u0908 \u0938\u092E\u094D\u092E\u093E\u0928 \u090F\u0935\u0902 \u091B\u093E\u0924\u094D\u0930 \u0909\u092A\u0932\u092C\u094D\u0927\u093F\u092F\u093E\u0901 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0924\u0925\u093E \u0938\u0915\u094D\u0930\u093F\u092F \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915\u094B\u0902 \u0926\u094D\u0935\u093E\u0930\u093E \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0930\u093E\u091C\u094D\u092F, \u0935\u093F\u0936\u094D\u0935\u0935\u093F\u0926\u094D\u092F\u093E\u0932\u092F \u0914\u0930 \u0938\u0902\u0938\u094D\u0925\u093E\u0928 \u0938\u094D\u0924\u0930\u0940\u092F \u0938\u092E\u094D\u092E\u093E\u0928\u094B\u0902 \u090F\u0935\u0902 \u0909\u092A\u0932\u092C\u094D\u0927\u093F\u092F\u094B\u0902 \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u092A\u0922\u093C\u0947\u0902\u0964"
    }
  },
  {
    path: "/notices",
    changefreq: "daily",
    priority: "0.8",
    en: {
      title: "Official Notices & Circulars | NSS GEC Godda",
      description: "Stay updated with official NSS GEC Godda circulars, pinned announcements, camp reporting instructions, and downloadable institutional PDFs."
    },
    hi: {
      title: "\u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u0938\u0942\u091A\u0928\u093E\u090F\u0901 \u090F\u0935\u0902 \u092A\u0930\u093F\u092A\u0924\u094D\u0930 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0915\u0947 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u092A\u0930\u093F\u092A\u0924\u094D\u0930\u094B\u0902, \u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u0938\u0942\u091A\u0928\u093E\u0913\u0902, \u0936\u093F\u0935\u093F\u0930 \u0928\u093F\u0930\u094D\u0926\u0947\u0936\u094B\u0902 \u0914\u0930 \u0921\u093E\u0909\u0928\u0932\u094B\u0921 \u092F\u094B\u0917\u094D\u092F \u092A\u0940\u0921\u0940\u090F\u092B \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u094B\u0902 \u0938\u0947 \u0905\u0926\u094D\u092F\u0924\u0928 \u0930\u0939\u0947\u0902\u0964"
    }
  },
  {
    path: "/blood-donation",
    changefreq: "monthly",
    priority: "0.8",
    en: {
      title: "Blood Donation Cell & Donor Pledge | NSS GEC Godda",
      description: "Support voluntary blood donation at GEC Godda. View upcoming blood camps, eligibility guidelines, and submit a confidential student donor pledge."
    },
    hi: {
      title: "\u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u092A\u094D\u0930\u0915\u094B\u0937\u094D\u0920 \u090F\u0935\u0902 \u0930\u0915\u094D\u0924\u0926\u093E\u0924\u093E \u0938\u0902\u0915\u0932\u094D\u092A | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u092E\u0947\u0902 \u0938\u094D\u0935\u0948\u091A\u094D\u091B\u093F\u0915 \u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u0915\u094B \u092C\u0922\u093C\u093E\u0935\u093E \u0926\u0947\u0902\u0964 \u0906\u0917\u093E\u092E\u0940 \u0930\u0915\u094D\u0924\u0926\u093E\u0928 \u0936\u093F\u0935\u093F\u0930, \u092A\u093E\u0924\u094D\u0930\u0924\u093E \u0926\u093F\u0936\u093E\u0928\u093F\u0930\u094D\u0926\u0947\u0936 \u0926\u0947\u0916\u0947\u0902 \u0914\u0930 \u0917\u094B\u092A\u0928\u0940\u092F \u0930\u0915\u094D\u0924\u0926\u093E\u0924\u093E \u0938\u0902\u0915\u0932\u094D\u092A \u0926\u0930\u094D\u091C \u0915\u0930\u0947\u0902\u0964"
    }
  },
  {
    path: "/certificate-verify",
    changefreq: "monthly",
    priority: "0.8",
    en: {
      title: "Certificate Verification Portal | NSS GEC Godda",
      description: "Verify the authenticity of official NSS GEC Godda volunteer, special camp, and event certificates online using the unique certificate identifier."
    },
    hi: {
      title: "\u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930 \u0938\u0924\u094D\u092F\u093E\u092A\u0928 \u092A\u094B\u0930\u094D\u091F\u0932 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u0935\u093F\u0936\u093F\u0937\u094D\u091F \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930 \u0906\u0908\u0921\u0940 \u0915\u093E \u0909\u092A\u092F\u094B\u0917 \u0915\u0930\u0915\u0947 \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0926\u094D\u0935\u093E\u0930\u093E \u091C\u093E\u0930\u0940 \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915, \u0935\u093F\u0936\u0947\u0937 \u0936\u093F\u0935\u093F\u0930 \u090F\u0935\u0902 \u0915\u093E\u0930\u094D\u092F\u0915\u094D\u0930\u092E \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930\u094B\u0902 \u0915\u0940 \u0938\u0924\u094D\u092F\u0924\u093E \u091C\u093E\u0902\u091A\u0947\u0902\u0964"
    }
  },
  {
    path: "/contact",
    changefreq: "monthly",
    priority: "0.7",
    en: {
      title: "Contact & Campus Location Map | NSS GEC Godda",
      description: "Contact the NSS Unit at Government Engineering College Godda, Jharkhand. Find campus coordinates, office hours, and submit institutional enquiries."
    },
    hi: {
      title: "\u0938\u0902\u092A\u0930\u094D\u0915 \u090F\u0935\u0902 \u092A\u0930\u093F\u0938\u0930 \u092E\u093E\u0928\u091A\u093F\u0924\u094D\u0930 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u0930\u093E\u091C\u0915\u0940\u092F \u0905\u092D\u093F\u092F\u0902\u0924\u094D\u0930\u0923 \u092E\u0939\u093E\u0935\u093F\u0926\u094D\u092F\u093E\u0932\u092F \u0917\u094B\u0921\u094D\u0921\u093E, \u091D\u093E\u0930\u0916\u0902\u0921 \u0915\u0940 \u090F\u0928\u090F\u0938\u090F\u0938 \u0907\u0915\u093E\u0908 \u0938\u0947 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0902\u0964 \u092A\u0930\u093F\u0938\u0930 \u0915\u093E \u092A\u0924\u093E, \u0915\u093E\u0930\u094D\u092F\u093E\u0932\u092F \u0938\u092E\u092F \u0926\u0947\u0916\u0947\u0902 \u0914\u0930 \u0938\u0902\u0926\u0947\u0936 \u092D\u0947\u091C\u0947\u0902\u0964"
    }
  },
  {
    path: "/privacy",
    changefreq: "monthly",
    priority: "0.4",
    en: {
      title: "Privacy Policy & Data Protection | NSS GEC Godda",
      description: "Review how NSS GEC Godda collects, safeguards, and limits public exposure of volunteer, blood donor, and enquiry records on our platform."
    },
    hi: {
      title: "\u0917\u094B\u092A\u0928\u0940\u092F\u0924\u093E \u0928\u0940\u0924\u093F \u090F\u0935\u0902 \u0921\u0947\u091F\u093E \u0938\u0941\u0930\u0915\u094D\u0937\u093E | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u091C\u093E\u0928\u0947\u0902 \u0915\u093F \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u092E\u0902\u091A \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915\u094B\u0902, \u0930\u0915\u094D\u0924\u0926\u093E\u0924\u093E\u0913\u0902 \u0914\u0930 \u0938\u0902\u092A\u0930\u094D\u0915 \u0906\u0935\u0947\u0926\u0928\u094B\u0902 \u0915\u0947 \u0935\u094D\u092F\u0915\u094D\u0924\u093F\u0917\u0924 \u0921\u0947\u091F\u093E \u0915\u0940 \u0938\u0941\u0930\u0915\u094D\u0937\u093E \u0914\u0930 \u0917\u094B\u092A\u0928\u0940\u092F\u0924\u093E \u0915\u0948\u0938\u0947 \u0938\u0941\u0928\u093F\u0936\u094D\u091A\u093F\u0924 \u0915\u0930\u0924\u093E \u0939\u0948\u0964"
    }
  },
  {
    path: "/terms",
    changefreq: "monthly",
    priority: "0.4",
    en: {
      title: "Terms & Conditions of Service | NSS GEC Godda",
      description: "Read the official terms and conditions governing student volunteer participation, digital portal access, and certificate issuance at NSS GEC Godda."
    },
    hi: {
      title: "\u0938\u0947\u0935\u093E \u0915\u0940 \u0928\u093F\u092F\u092E \u090F\u0935\u0902 \u0936\u0930\u094D\u0924\u0947\u0902 | \u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E",
      description: "\u090F\u0928\u090F\u0938\u090F\u0938 \u091C\u0940\u0908\u0938\u0940 \u0917\u094B\u0921\u094D\u0921\u093E \u0921\u093F\u091C\u093F\u091F\u0932 \u092A\u094B\u0930\u094D\u091F\u0932 \u0915\u0947 \u0909\u092A\u092F\u094B\u0917, \u091B\u093E\u0924\u094D\u0930 \u0938\u094D\u0935\u092F\u0902\u0938\u0947\u0935\u0915 \u0938\u0939\u092D\u093E\u0917\u093F\u0924\u093E \u0914\u0930 \u092A\u094D\u0930\u092E\u093E\u0923\u092A\u0924\u094D\u0930 \u091C\u093E\u0930\u0940 \u0915\u0930\u0928\u0947 \u0938\u0902\u092C\u0902\u0927\u0940 \u0906\u0927\u093F\u0915\u093E\u0930\u093F\u0915 \u0928\u093F\u092F\u092E \u090F\u0935\u0902 \u0936\u0930\u094D\u0924\u0947\u0902 \u092A\u0922\u093C\u0947\u0902\u0964"
    }
  }
];
function normalizePathname(pathname) {
  const clean = (pathname || "/").split("?")[0].split("#")[0].trim();
  if (!clean || clean === "/") return "/";
  return clean.endsWith("/") ? clean.slice(0, -1) : clean;
}
function normalizeBaseUrl(rawUrl) {
  const fallback = "https://nss-gec-godda.example.edu.in";
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}
function buildCanonicalUrl(baseUrl, pathname) {
  const origin = normalizeBaseUrl(baseUrl);
  const path3 = normalizePathname(pathname);
  return path3 === "/" ? `${origin}/` : `${origin}${path3}`;
}
function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function buildSitemapXml(baseUrl, lastmod) {
  const safeBase = normalizeBaseUrl(baseUrl);
  const effectiveDate = lastmod || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const urlNodes = PUBLIC_INDEXABLE_ROUTES.map((route) => {
    const loc = buildCanonicalUrl(safeBase, route.path);
    return [
      "  <url>",
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(effectiveDate)}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      "  </url>"
    ].join("\n");
  }).join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlNodes,
    "</urlset>",
    ""
  ].join("\n");
}
function buildRobotsTxt(baseUrl) {
  const safeBase = normalizeBaseUrl(baseUrl);
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /superadmin",
    "Disallow: /my-hours",
    "Disallow: /api/",
    "",
    `Sitemap: ${safeBase}/sitemap.xml`,
    ""
  ].join("\n");
}

// src/utils/validation.ts
var VOLUNTEER_LOOKUP_ID_PATTERN = /^[A-Z0-9_-]{4,40}$/;
function normalizeVolunteerIdInput(raw) {
  return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
}
function isValidVolunteerLookupId(volunteerId) {
  return VOLUNTEER_LOOKUP_ID_PATTERN.test(normalizeVolunteerIdInput(volunteerId));
}

// src/utils/store.ts
function variantStockKey(size, color) {
  return `${size.trim()}__${color.trim()}`;
}
function resolveVariantStock(product, size, color) {
  const map = product.variantStock;
  if (map && typeof map === "object") {
    const exactKey = variantStockKey(size, color);
    if (typeof map[exactKey] === "number" && Number.isFinite(map[exactKey])) {
      return Math.max(0, Math.floor(map[exactKey]));
    }
  }
  return Math.max(0, Math.floor(Number(product.totalStock || 0)));
}
function calculateMerchandiseTotals(lines, settings) {
  if (!settings.storeEnabled) {
    throw new Error("The official NSS merchandise store is currently paused by unit administration.");
  }
  if (!lines || lines.length === 0) {
    throw new Error("Your cart is empty.");
  }
  if (lines.length > 30) {
    throw new Error("Maximum 30 distinct line items are allowed per order.");
  }
  const normalizedItems = [];
  let subtotalINR = 0;
  let totalQuantity = 0;
  let codAllowed = Boolean(settings.codEnabled);
  for (const line of lines) {
    const { product, size, color } = line;
    const qty = Math.floor(Number(line.quantity));
    if (!product || !product.active) {
      throw new Error(`Product "${product?.name || "Unknown"}" is unavailable.`);
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
      throw new Error(`Invalid quantity for "${product.name}". Maximum 25 per item.`);
    }
    if (!product.sizes.includes(size)) {
      throw new Error(`Selected size "${size}" is not available for "${product.name}".`);
    }
    if (!product.colors.includes(color)) {
      throw new Error(`Selected color "${color}" is not available for "${product.name}".`);
    }
    const availableStock = resolveVariantStock(product, size, color);
    if (qty > availableStock) {
      throw new Error(
        availableStock === 0 ? `"${product.name}" (${size} / ${color}) is out of stock.` : `Only ${availableStock} unit(s) remaining for "${product.name}" (${size} / ${color}).`
      );
    }
    const unitPriceINR = Math.max(1, Math.round(Number(product.priceINR)));
    const lineTotalINR = unitPriceINR * qty;
    if (!product.allowCod) {
      codAllowed = false;
    }
    subtotalINR += lineTotalINR;
    totalQuantity += qty;
    normalizedItems.push({
      productId: product.id,
      productName: product.name,
      size,
      color,
      quantity: qty,
      unitPriceINR,
      lineTotalINR,
      imageUrl: product.images?.[0] || ""
    });
  }
  const freeThreshold = Math.max(0, Math.round(Number(settings.freeShippingThresholdINR || 0)));
  const configuredFee = Math.max(0, Math.round(Number(settings.shippingFeeINR || 0)));
  const shippingINR = freeThreshold > 0 && subtotalINR >= freeThreshold ? 0 : configuredFee;
  const totalINR = subtotalINR + shippingINR;
  return {
    items: normalizedItems,
    subtotalINR,
    shippingINR,
    totalINR,
    codAllowed,
    totalQuantity
  };
}

// src/utils/hours.ts
var ABSOLUTE_MAX_EVENT_HOURS = 120;
var DEFAULT_SERVICE_HOURS_RULES = {
  maxHoursPerEvent: 40,
  defaultEventHours: 4,
  eligibleStatuses: ["Present"],
  requireApproval: true,
  allowPartialHours: true,
  officialTargetHours: null,
  officialTargetLabel: "",
  officialTargetLabelHi: "",
  milestones: [],
  correctionPolicyNote: "Attendance marks await officer approval before hours count toward verified totals. Any correction requires an administrative audit reason."
};
function normalizeServiceHoursRules(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SERVICE_HOURS_RULES, milestones: [] };
  }
  const maxHoursPerEvent = Math.min(
    ABSOLUTE_MAX_EVENT_HOURS,
    Math.max(1, Number.isFinite(Number(raw.maxHoursPerEvent)) ? Number(raw.maxHoursPerEvent) : 40)
  );
  const defaultEventHours = Math.min(
    maxHoursPerEvent,
    Math.max(0.5, Number.isFinite(Number(raw.defaultEventHours)) ? Number(raw.defaultEventHours) : 4)
  );
  const validStatusSet = /* @__PURE__ */ new Set(["Present", "Absent", "Excused"]);
  const eligibleStatuses = Array.isArray(raw.eligibleStatuses) ? Array.from(
    new Set(
      raw.eligibleStatuses.filter(
        (s) => validStatusSet.has(s)
      )
    )
  ) : ["Present"];
  const rawTarget = raw.officialTargetHours;
  const officialTargetHours = rawTarget !== null && rawTarget !== void 0 && Number.isFinite(Number(rawTarget)) && Number(rawTarget) > 0 ? Math.min(2e3, Math.round(Number(rawTarget) * 100) / 100) : null;
  const milestones = Array.isArray(raw.milestones) ? raw.milestones.filter((m) => m && typeof m.label === "string" && m.label.trim().length > 0 && Number(m.targetHours) > 0).slice(0, 8).map((m, idx) => ({
    id: String(m.id || `ms_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || `ms_${idx + 1}`,
    label: String(m.label).trim().slice(0, 100),
    labelHi: typeof m.labelHi === "string" ? m.labelHi.trim().slice(0, 100) : void 0,
    targetHours: Math.min(2e3, Math.round(Number(m.targetHours) * 100) / 100)
  })).sort((a, b) => a.targetHours - b.targetHours) : [];
  return {
    maxHoursPerEvent: Math.round(maxHoursPerEvent * 100) / 100,
    defaultEventHours: Math.round(defaultEventHours * 100) / 100,
    eligibleStatuses: eligibleStatuses.length > 0 ? eligibleStatuses : ["Present"],
    requireApproval: raw.requireApproval !== void 0 ? Boolean(raw.requireApproval) : true,
    allowPartialHours: raw.allowPartialHours !== void 0 ? Boolean(raw.allowPartialHours) : true,
    officialTargetHours,
    officialTargetLabel: typeof raw.officialTargetLabel === "string" ? raw.officialTargetLabel.trim().slice(0, 120) : "",
    officialTargetLabelHi: typeof raw.officialTargetLabelHi === "string" ? raw.officialTargetLabelHi.trim().slice(0, 120) : "",
    milestones,
    correctionPolicyNote: typeof raw.correctionPolicyNote === "string" && raw.correctionPolicyNote.trim() ? raw.correctionPolicyNote.trim().slice(0, 400) : DEFAULT_SERVICE_HOURS_RULES.correctionPolicyNote,
    updatedBy: typeof raw.updatedBy === "string" ? raw.updatedBy : void 0,
    updatedAt: raw.updatedAt
  };
}
function validateServiceHourEntry(params) {
  const rules = params.rules ? normalizeServiceHoursRules(params.rules) : DEFAULT_SERVICE_HOURS_RULES;
  const eventCap = params.event?.maxHours && Number.isFinite(Number(params.event.maxHours)) && Number(params.event.maxHours) > 0 ? Number(params.event.maxHours) : rules.maxHoursPerEvent;
  const effectiveMaxHours = Math.min(rules.maxHoursPerEvent, eventCap);
  if (params.requiresReason) {
    const cleanReason = String(params.reason || "").trim();
    if (cleanReason.length < 5 || cleanReason.length > 400) {
      return {
        valid: false,
        normalizedHours: 0,
        effectiveMaxHours,
        error: "A clear reason (5\u2013400 characters) is required for rejecting or correcting service hours."
      };
    }
  }
  const eligible = rules.eligibleStatuses.includes(params.status);
  if (!eligible) {
    return {
      valid: true,
      normalizedHours: 0,
      effectiveMaxHours
    };
  }
  const rawHours = Number(params.hoursCredited);
  if (!Number.isFinite(rawHours) || rawHours < 0) {
    return {
      valid: false,
      normalizedHours: 0,
      effectiveMaxHours,
      error: "Service hours must be a non-negative number."
    };
  }
  const rounded = Math.round(rawHours * 100) / 100;
  if (!rules.allowPartialHours && !Number.isInteger(rounded)) {
    return {
      valid: false,
      normalizedHours: rounded,
      effectiveMaxHours,
      error: "Whole-number hours are required under the active NSS unit rules."
    };
  }
  if (rounded > effectiveMaxHours) {
    return {
      valid: false,
      normalizedHours: rounded,
      effectiveMaxHours,
      error: `Hours cannot exceed the maximum limit of ${effectiveMaxHours} hrs for this event.`
    };
  }
  return {
    valid: true,
    normalizedHours: rounded,
    effectiveMaxHours
  };
}

// src/utils/visitorAnalytics.ts
var VISIT_COOLDOWN_MS = 30 * 60 * 1e3;
var VISITOR_COOKIE_NAME = "nss_vid";
function createEmptyVisitorAnalytics() {
  return {
    totalVisits: 0,
    uniqueVisitors: 0,
    lastVisitAt: null,
    knownVisitorIds: [],
    daily: {}
  };
}
function isValidVisitorSessionId(raw) {
  return typeof raw === "string" && /^[a-zA-Z0-9_-]{16,80}$/.test(raw);
}
function formatUtcDateKey(timestampMs) {
  return new Date(timestampMs).toISOString().slice(0, 10);
}
function recordVisitorSessionEvent(params) {
  const { state, visitorId, nowMs, sessionLastTrackedMap: sessionLastTrackedMap2 } = params;
  const dateKey = formatUtcDateKey(nowMs);
  const prevTrackedAt = sessionLastTrackedMap2.get(visitorId) ?? 0;
  if (prevTrackedAt > 0 && nowMs - prevTrackedAt < VISIT_COOLDOWN_MS) {
    return {
      tracked: false,
      totalVisits: state.totalVisits,
      uniqueVisitors: state.uniqueVisitors
    };
  }
  sessionLastTrackedMap2.set(visitorId, nowMs);
  if (sessionLastTrackedMap2.size > 1e4) {
    const oldestKey = sessionLastTrackedMap2.keys().next().value;
    if (oldestKey) sessionLastTrackedMap2.delete(oldestKey);
  }
  const isNewUnique = !state.knownVisitorIds.includes(visitorId);
  if (isNewUnique) {
    state.knownVisitorIds.push(visitorId);
    if (state.knownVisitorIds.length > 5e4) {
      state.knownVisitorIds.splice(0, state.knownVisitorIds.length - 5e4);
    }
    state.uniqueVisitors += 1;
  }
  state.totalVisits += 1;
  state.lastVisitAt = new Date(nowMs).toISOString();
  if (!state.daily[dateKey]) {
    state.daily[dateKey] = { visits: 0, visitorIds: [] };
  }
  state.daily[dateKey].visits += 1;
  if (!state.daily[dateKey].visitorIds.includes(visitorId)) {
    state.daily[dateKey].visitorIds.push(visitorId);
  }
  const allDays = Object.keys(state.daily).sort();
  if (allDays.length > 90) {
    for (const oldDay of allDays.slice(0, allDays.length - 90)) {
      delete state.daily[oldDay];
    }
  }
  return {
    tracked: true,
    totalVisits: state.totalVisits,
    uniqueVisitors: state.uniqueVisitors
  };
}
function buildVisitorAnalyticsSummary(state, nowMs = Date.now(), daysBack = 30) {
  const todayKey = formatUtcDateKey(nowMs);
  const todayBucket = state.daily[todayKey];
  const series = [];
  for (let offset = daysBack - 1; offset >= 0; offset -= 1) {
    const dayMs = nowMs - offset * 864e5;
    const key = formatUtcDateKey(dayMs);
    const bucket = state.daily[key];
    series.push({
      date: key,
      visits: bucket ? bucket.visits : 0,
      uniqueSessions: bucket ? bucket.visitorIds.length : 0
    });
  }
  const last7DaysVisits = series.slice(-7).reduce((sum, item) => sum + item.visits, 0);
  return {
    totalVisits: state.totalVisits,
    uniqueVisitors: state.uniqueVisitors,
    todayVisits: todayBucket ? todayBucket.visits : 0,
    todayUniqueVisitors: todayBucket ? todayBucket.visitorIds.length : 0,
    last7DaysVisits,
    lastVisitAt: state.lastVisitAt,
    dailySeries: series
  };
}

// src/utils/coordinatorHours.ts
var MAX_COORDINATOR_HOURS_PER_ENTRY = 500;
var MAX_COORDINATOR_CSV_ROWS = 5e3;
function normalizeEntryStatus(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "approved" || s === "verified" || s === "present" || s === "completed" || s === "done") {
    return "Approved";
  }
  if (s === "pending" || s === "awaiting" || s === "submitted" || s === "review" || s === "under review") {
    return "Pending";
  }
  if (s === "rejected" || s === "declined" || s === "cancelled" || s === "invalid") {
    return "Rejected";
  }
  if (s === "absent") {
    return "Absent";
  }
  if (s === "excused") {
    return "Excused";
  }
  return null;
}
function normalizeCoordinatorDate(raw) {
  const s = String(raw ?? "").trim().slice(0, 30);
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2e3 && year <= 2100) {
      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return s;
}
function splitBranchBatch(rawBranchBatch) {
  const cleaned = String(rawBranchBatch || "").trim();
  if (!cleaned) {
    return { department: "GEC Godda", batch: "\u2014" };
  }
  const sepMatch = /^(.+?)\s*(?:·|\||\/|,|\s-\s)\s*(.+)$/.exec(cleaned);
  if (sepMatch) {
    const left = sepMatch[1].trim();
    const right = sepMatch[2].trim();
    if (left && right) {
      return {
        department: left.slice(0, 120),
        batch: right.slice(0, 30)
      };
    }
  }
  const trailingBatch = /^(.+?)\s*[([]?((?:19|20)\d{2}(?:\s*-\s*(?:\d{2}|\d{4}))?)[)\]]?$/.exec(cleaned);
  if (trailingBatch) {
    const dept = trailingBatch[1].trim().replace(/[-,]+$/, "").trim();
    const batch = trailingBatch[2].replace(/\s+/g, "");
    if (dept.length >= 2) {
      return {
        department: dept.slice(0, 120),
        batch: batch.slice(0, 30)
      };
    }
  }
  return {
    department: cleaned.slice(0, 120),
    batch: "\u2014"
  };
}
function validateCoordinatorRowInput(raw) {
  const volunteerId = normalizeVolunteerIdInput(String(raw.volunteerId ?? ""));
  if (!volunteerId || !isValidVolunteerLookupId(volunteerId)) {
    return {
      ok: false,
      error: "Volunteer_ID must be 4\u201340 characters using letters, numbers, hyphens, or underscores."
    };
  }
  const name = String(raw.name ?? "").trim().slice(0, 120);
  if (name.length < 2) {
    return { ok: false, error: "Name must be at least 2 characters." };
  }
  const branchBatch = String(raw.branchBatch ?? "").trim().slice(0, 120) || "GEC Godda";
  const eventName = String(raw.eventName ?? "").trim().slice(0, 180);
  if (eventName.length < 2) {
    return { ok: false, error: "Event_Name must be at least 2 characters." };
  }
  const eventDate = normalizeCoordinatorDate(raw.eventDate) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const rawHoursStr = String(raw.hours ?? "").trim();
  const parsedHours = rawHoursStr === "" ? NaN : Number(rawHoursStr);
  if (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > MAX_COORDINATOR_HOURS_PER_ENTRY) {
    return {
      ok: false,
      error: `Hours must be a valid number between 0 and ${MAX_COORDINATOR_HOURS_PER_ENTRY}.`
    };
  }
  const hours = Math.round(parsedHours * 100) / 100;
  const status = normalizeEntryStatus(raw.status);
  if (!status) {
    return {
      ok: false,
      error: "Status must be Approved, Pending, Rejected, Absent, or Excused (Present also accepted)."
    };
  }
  return {
    ok: true,
    value: {
      volunteerId,
      name,
      branchBatch,
      eventName,
      eventDate,
      hours,
      status
    }
  };
}
function buildCoordinatorEntryDedupeKey(entry) {
  return [
    normalizeVolunteerIdInput(entry.volunteerId),
    entry.eventName.trim().toLowerCase().replace(/\s+/g, " "),
    normalizeCoordinatorDate(entry.eventDate)
  ].join("||");
}
function mapEntryStatusToPublicRecord(status) {
  switch (status) {
    case "Approved":
      return { attendanceStatus: "Present", verificationStatus: "Approved" };
    case "Pending":
      return { attendanceStatus: "Present", verificationStatus: "Pending" };
    case "Rejected":
      return { attendanceStatus: "Present", verificationStatus: "Rejected" };
    case "Absent":
      return { attendanceStatus: "Absent", verificationStatus: "Approved" };
    case "Excused":
      return { attendanceStatus: "Excused", verificationStatus: "Pending" };
  }
}
function summarizeCoordinatorVolunteers(entries) {
  const byVol = /* @__PURE__ */ new Map();
  const sorted = [...entries].sort(
    (a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
  );
  for (const entry of sorted) {
    const vid = normalizeVolunteerIdInput(entry.volunteerId);
    if (!vid) continue;
    const existing = byVol.get(vid);
    const hrs = Math.max(0, Math.round(Number(entry.hours || 0) * 100) / 100);
    const isApproved = entry.status === "Approved";
    const isPending = entry.status === "Pending" || entry.status === "Excused";
    if (!existing) {
      byVol.set(vid, {
        volunteerId: vid,
        name: entry.name,
        branchBatch: entry.branchBatch,
        approvedHours: isApproved ? hrs : 0,
        pendingHours: isPending ? hrs : 0,
        totalEntries: 1,
        approvedEntries: isApproved ? 1 : 0,
        lastUpdated: entry.updatedAt || entry.eventDate || ""
      });
    } else {
      existing.approvedHours = Math.round((existing.approvedHours + (isApproved ? hrs : 0)) * 100) / 100;
      existing.pendingHours = Math.round((existing.pendingHours + (isPending ? hrs : 0)) * 100) / 100;
      existing.totalEntries += 1;
      if (isApproved) existing.approvedEntries += 1;
      if ((entry.updatedAt || "") > existing.lastUpdated) {
        existing.lastUpdated = entry.updatedAt;
        existing.name = entry.name;
        existing.branchBatch = entry.branchBatch;
      }
    }
  }
  return Array.from(byVol.values()).sort((a, b) => a.volunteerId.localeCompare(b.volunteerId));
}
function buildCoordinatorPublicLedger(volunteerId, entries) {
  const normalizedVid = normalizeVolunteerIdInput(volunteerId);
  if (!normalizedVid || !isValidVolunteerLookupId(normalizedVid)) return null;
  const matching = entries.filter((e) => normalizeVolunteerIdInput(e.volunteerId) === normalizedVid).sort((a, b) => String(b.eventDate || "").localeCompare(String(a.eventDate || "")));
  if (matching.length === 0) return null;
  const latestProfileEntry = [...matching].sort(
    (a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
  )[0];
  const { department, batch } = splitBranchBatch(latestProfileEntry.branchBatch);
  let attendanceHours = 0;
  let pendingHours = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let eventsAttendedCount = 0;
  let latestUpdatedIso = "";
  const records = matching.slice(0, 100).map((entry, idx) => {
    const mapped = mapEntryStatusToPublicRecord(entry.status);
    const hrs = Math.max(0, Math.round(Number(entry.hours || 0) * 100) / 100);
    if (entry.status === "Approved") {
      attendanceHours = Math.round((attendanceHours + hrs) * 100) / 100;
      eventsAttendedCount += 1;
    } else if (entry.status === "Pending") {
      pendingHours = Math.round((pendingHours + hrs) * 100) / 100;
      pendingCount += 1;
    } else if (entry.status === "Excused") {
      pendingCount += 1;
    } else if (entry.status === "Rejected") {
      rejectedCount += 1;
    }
    if ((entry.updatedAt || "") > latestUpdatedIso) {
      latestUpdatedIso = entry.updatedAt;
    }
    return {
      eventId: entry.id || `coord_evt_${idx + 1}`,
      eventTitle: entry.eventName,
      eventCategory: "Coordinator Ledger",
      eventDate: entry.eventDate,
      status: mapped.attendanceStatus,
      hoursCredited: entry.status === "Absent" ? 0 : hrs,
      verificationStatus: mapped.verificationStatus
    };
  });
  return {
    volunteerId: normalizedVid,
    fullName: latestProfileEntry.name,
    department,
    batch,
    semester: "Coordinator Record",
    membershipStatus: "Active",
    attendanceHours,
    adjustmentHours: 0,
    totalHours: attendanceHours,
    pendingHours,
    pendingCount,
    rejectedCount,
    eventsAttendedCount,
    lastUpdatedIso: latestUpdatedIso || (/* @__PURE__ */ new Date()).toISOString(),
    records
  };
}

// src/utils/adminPermissions.ts
var ADMIN_PERMISSION_DEFINITIONS = [
  {
    key: "hero_banner",
    label: "Homepage Hero & Banner",
    description: "Main hero title, subtitle, tagline, institutional logos, and homepage hero slider images."
  },
  {
    key: "objectives",
    label: "Institutional Mandate & Objectives",
    description: "Our Objectives cards, About Unit copy, Unit Statistics, Achievements, Collaborators, and Voices."
  },
  {
    key: "notices",
    label: "Notices & Announcements",
    description: "Top announcement bar, Latest Updates marquee/cards, and Official Notices & Circulars."
  },
  {
    key: "activities_events",
    label: "Activities, Events & Attendance",
    description: "Routine activities, event schedules, event registrations, and event attendance tracking."
  },
  {
    key: "gallery",
    label: "Gallery Photos & Albums",
    description: "Photo albums, campus event gallery photographs, and documentary media items."
  },
  {
    key: "merchandise",
    label: "Merchandise Store & Pricing",
    description: "Merchandise catalog, pricing, inventory, order updates, and store settings (Razorpay stays Superadmin-only)."
  },
  {
    key: "volunteers_hours",
    label: "Volunteers & Service Hours Ledger",
    description: "My Hours & CSV Ledger, Volunteer Registry, service hours approvals, rules, and audit logs."
  },
  {
    key: "certificates",
    label: "Certificates",
    description: "Issue, revoke, and manage verified volunteer and event certificates."
  },
  {
    key: "support_contact",
    label: "Support & Contact Details",
    description: "Campus contact details, map coordinates, Blood Donors, Contact Inquiries, Team Directory, Blog, and FAQs."
  },
  {
    key: "footer_navigation",
    label: "Footer & Navigation Links",
    description: "Footer social links and legal policy documents (Privacy Policy & Terms & Conditions)."
  }
];
var DEFAULT_ADMIN_PERMISSIONS = {
  hero_banner: true,
  objectives: true,
  notices: true,
  activities_events: true,
  gallery: true,
  merchandise: true,
  volunteers_hours: true,
  certificates: true,
  support_contact: true,
  footer_navigation: true
};
var ADMIN_PERMISSION_KEYS = ADMIN_PERMISSION_DEFINITIONS.map(
  (def) => def.key
);
function getPermissionLabel(key) {
  return ADMIN_PERMISSION_DEFINITIONS.find((d) => d.key === key)?.label || key;
}
function normalizeAdminPermissionMap(raw, fallback = DEFAULT_ADMIN_PERMISSIONS) {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const result = { ...fallback };
  for (const key of ADMIN_PERMISSION_KEYS) {
    if (typeof input[key] === "boolean") {
      result[key] = input[key];
    }
  }
  return result;
}
function normalizeAdminPermissionOverrides(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const input = raw;
  const cleaned = {};
  for (const key of ADMIN_PERMISSION_KEYS) {
    if (typeof input[key] === "boolean") {
      cleaned[key] = input[key];
    }
  }
  return cleaned;
}
function resolveEffectiveAdminPermissions(globalPermissions, accountOverrides) {
  const base = normalizeAdminPermissionMap(globalPermissions, DEFAULT_ADMIN_PERMISSIONS);
  if (!accountOverrides || typeof accountOverrides !== "object") {
    return base;
  }
  const overrides = normalizeAdminPermissionOverrides(accountOverrides);
  return {
    ...base,
    ...overrides
  };
}
function resolvePermissionKeyForCollection(collectionName) {
  switch (collectionName) {
    case "activities":
    case "events":
    case "attendance":
    case "eventRegistrations":
      return "activities_events";
    case "notices":
    case "latestUpdates":
      return "notices";
    case "galleryAlbums":
    case "galleryItems":
      return "gallery";
    case "merchandiseProducts":
    case "merchandiseOrders":
    case "merchandiseOrderTrackers":
      return "merchandise";
    case "volunteers":
    case "hourAuditLogs":
    case "publicVolunteerHours":
      return "volunteers_hours";
    case "certificates":
    case "certificateVerifications":
    case "certificateTemplates":
      return "certificates";
    case "bloodDonors":
    case "contactMessages":
    case "teamMembers":
    case "blogPosts":
    case "faqs":
      return "support_contact";
    case "achievements":
      return "objectives";
    default:
      return null;
  }
}
function resolvePermissionKeyForSiteContentDoc(docKey) {
  switch (docKey) {
    case "heroSlides":
      return "hero_banner";
    case "objectives":
    case "collaborators":
    case "professorMessages":
    case "statistics":
      return "objectives";
    case "storeSettings":
      return "merchandise";
    case "serviceHoursRules":
      return "volunteers_hours";
    case "legal":
      return "footer_navigation";
    case "settings":
      return "composite_settings";
    case "contactInfo":
      return "composite_contactInfo";
    default:
      return null;
  }
}
var SETTINGS_FIELD_GROUPS = {
  hero_banner: [
    "heroTitle",
    "heroTitleHi",
    "heroSubtitle",
    "heroSubtitleHi",
    "officialLogoUrl",
    "collegeSealUrl"
  ],
  notices: [
    "announcementText",
    "announcementTextHi",
    "announcementLink",
    "announcementActive"
  ],
  objectives: [
    "aboutUnitIntro",
    "aboutUnitIntroHi",
    "aboutUnitVision",
    "aboutUnitVisionHi",
    "aboutUnitMission",
    "aboutUnitMissionHi"
  ]
};
function normalizeFieldVal(val) {
  if (val === void 0 || val === null) return "";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return String(val);
  if (typeof val === "string") return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}
function stableSocialSignature(raw) {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const keys = ["facebook", "instagram", "x", "youtube", "linkedin"];
  return JSON.stringify(
    keys.map((k) => [k, typeof obj[k] === "string" ? obj[k].trim() : ""])
  );
}
function findBlockedPermissionForSettingsUpdate(existingData, incomingData, permissions) {
  const existing = existingData || {};
  const groups = [
    "hero_banner",
    "notices",
    "objectives"
  ];
  if (!permissions.hero_banner && !permissions.notices && !permissions.objectives) {
    return "hero_banner";
  }
  for (const group of groups) {
    if (permissions[group]) continue;
    for (const field of SETTINGS_FIELD_GROUPS[group]) {
      if (!(field in incomingData)) continue;
      const nextVal = incomingData[field];
      const prevVal = existing[field];
      if (field === "announcementActive") {
        const prevBool = typeof prevVal === "boolean" ? prevVal : true;
        const nextBool = Boolean(nextVal);
        if (nextBool !== prevBool) return group;
        continue;
      }
      if (normalizeFieldVal(nextVal) !== normalizeFieldVal(prevVal)) {
        return group;
      }
    }
  }
  return null;
}
function findBlockedPermissionForContactInfoUpdate(existingData, incomingData, permissions) {
  const existing = existingData || {};
  if (!permissions.support_contact && !permissions.footer_navigation) {
    return "support_contact";
  }
  if (!permissions.footer_navigation && "socialLinks" in incomingData) {
    if (stableSocialSignature(incomingData.socialLinks) !== stableSocialSignature(existing.socialLinks)) {
      return "footer_navigation";
    }
  }
  if (!permissions.support_contact) {
    const supportFields = [
      "institutionName",
      "institutionNameHi",
      "address",
      "addressHi",
      "officialEmail",
      "contactPhone",
      "officeHours",
      "officeHoursHi",
      "latitude",
      "longitude"
    ];
    for (const field of supportFields) {
      if (!(field in incomingData)) continue;
      if (normalizeFieldVal(incomingData[field]) !== normalizeFieldVal(existing[field])) {
        return "support_contact";
      }
    }
  }
  return null;
}
function resolvePermissionKeyForUploadSection(section) {
  switch (String(section || "").trim().toLowerCase()) {
    case "branding":
    case "hero":
      return "hero_banner";
    case "objectives":
    case "achievements":
      return "objectives";
    case "notices":
      return "notices";
    case "activities":
    case "events":
      return "activities_events";
    case "gallery":
      return "gallery";
    case "merchandise":
      return "merchandise";
    case "certificates":
      return "certificates";
    case "team":
    case "blog":
      return "support_contact";
    default:
      return null;
  }
}

// src/utils/rbacAuth.ts
import crypto from "crypto";
var PORTAL_SESSION_COOKIE_NAME = "nss_portal_session";
var PORTAL_TOKEN_TTL_MS = 8 * 60 * 60 * 1e3;
function resolveStatelessSigningSecret(params) {
  const explicitSecret = String(
    params.sessionSecret || params.portalTokenSecret || params.tokenSigningSecret || ""
  ).trim();
  if (explicitSecret.length > 0) {
    return crypto.createHmac("sha256", "nss-gec-godda-session-secret-v1").update(explicitSecret).digest("hex");
  }
  const superadminPassword = String(params.superadminPassword || "").trim();
  if (superadminPassword.length > 0) {
    const material = `${superadminPassword}|${normalizeEmail(params.superadminEmail || "")}|${String(params.projectId || "").trim()}`;
    return crypto.createHmac("sha256", "nss-gec-godda-superadmin-derived-secret-v1").update(material).digest("hex");
  }
  return null;
}
function normalizeAdminId(raw) {
  return String(raw || "").trim().toUpperCase();
}
function isValidAdminId(adminId) {
  return /^[A-Z0-9_-]{3,40}$/.test(normalizeAdminId(adminId));
}
function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}
function isValidEmail(raw) {
  const cleaned = normalizeEmail(raw);
  return cleaned.length >= 5 && cleaned.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}
function timingSafeStringEqual(candidate, expected) {
  const hashA = crypto.createHash("sha256").update(String(candidate)).digest();
  const hashB = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
function hashSecretScrypt(secret) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(secret, salt, 64).toString("hex");
  return { salt, hash };
}
function verifySecretScrypt(candidate, salt, expectedHash) {
  if (!candidate || !salt || !expectedHash) return false;
  try {
    const expectedBuf = Buffer.from(expectedHash, "hex");
    if (expectedBuf.length !== 64) return false;
    const derivedBuf = crypto.scryptSync(candidate, salt, 64);
    return derivedBuf.length === expectedBuf.length && crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}
function resolveSuperadminPolicy(params) {
  const cleanEnvEmail = normalizeEmail(params.envEmail || "");
  const cleanEnvPassword = String(params.envPassword || "").trim();
  if (cleanEnvEmail && cleanEnvPassword && isValidEmail(cleanEnvEmail)) {
    return {
      configured: true,
      source: "env",
      email: cleanEnvEmail
    };
  }
  const rec = params.setupRecord;
  if (rec && isValidEmail(rec.email) && rec.passwordHash && rec.passwordSalt) {
    return {
      configured: true,
      source: "setup",
      email: normalizeEmail(rec.email)
    };
  }
  return {
    configured: false,
    source: "unconfigured",
    email: null
  };
}
function verifySuperadminCredentials(params) {
  const policy = resolveSuperadminPolicy(params);
  if (!policy.configured || !policy.email) return false;
  const candidateEmail = normalizeEmail(params.email);
  if (!candidateEmail || !params.password) return false;
  if (!timingSafeStringEqual(candidateEmail, policy.email)) return false;
  if (policy.source === "env") {
    const expectedPassword = String(params.envPassword || "").trim();
    return timingSafeStringEqual(params.password, expectedPassword);
  }
  const rec = params.setupRecord;
  return verifySecretScrypt(params.password, rec.passwordSalt, rec.passwordHash);
}
function issuePortalToken(params) {
  const now = params.nowMs ?? Date.now();
  const ttl = params.ttlMs ?? PORTAL_TOKEN_TTL_MS;
  const exp = now + ttl;
  const payload = {
    role: params.role,
    sub: params.subject,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
    ...params.adminId ? { adminId: params.adminId } : {},
    ...params.displayName ? { displayName: params.displayName } : {},
    ...params.permissions ? { permissions: params.permissions } : {}
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", params.signingSecret).update(encodedPayload).digest("base64url");
  return {
    token: `${encodedPayload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    payload
  };
}
function verifyPortalToken(params) {
  const token = String(params.token || "").trim();
  if (!token || !params.signingSecret) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };
  try {
    const expectedSig = crypto.createHmac("sha256", params.signingSecret).update(encodedPayload).digest("base64url");
    const sigBuf = Buffer.from(providedSig, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false };
    }
    const parsed = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (parsed.role !== "admin" && parsed.role !== "superadmin") return { valid: false };
    if (typeof parsed.sub !== "string" || !parsed.sub.trim()) return { valid: false };
    if (typeof parsed.exp !== "number" || parsed.exp <= (params.nowMs ?? Date.now())) {
      return { valid: false };
    }
    return {
      valid: true,
      payload: {
        role: parsed.role,
        sub: parsed.sub,
        iat: Number(parsed.iat || 0),
        exp: parsed.exp,
        jti: String(parsed.jti || ""),
        ...typeof parsed.adminId === "string" && parsed.adminId.trim() ? { adminId: parsed.adminId.trim() } : {},
        ...typeof parsed.displayName === "string" && parsed.displayName.trim() ? { displayName: parsed.displayName.trim() } : {},
        ...parsed.permissions && typeof parsed.permissions === "object" ? { permissions: normalizeAdminPermissionMap(parsed.permissions) } : {}
      }
    };
  } catch {
    return { valid: false };
  }
}
function authorizeRoleAccess(verifiedRole, allowedRoles) {
  if (!verifiedRole) return "unauthenticated";
  if (!allowedRoles.includes(verifiedRole)) return "forbidden";
  return "ok";
}
function toPublicAdminSummary(account) {
  return {
    id: account.id,
    adminId: account.adminId,
    displayName: account.displayName,
    disabled: Boolean(account.disabled),
    permissionOverrides: normalizeAdminPermissionOverrides(account.permissionOverrides),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    lastLoginAt: account.lastLoginAt || null
  };
}
function isSameOriginSafe(originHeader, hostHeader, forwardedHostHeader, appUrl) {
  if (!originHeader) return true;
  let parsedOriginHost = "";
  try {
    parsedOriginHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  if (!parsedOriginHost) return false;
  const allowedHosts = /* @__PURE__ */ new Set();
  const addHosts = (raw) => {
    const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
    for (const entry of list) {
      for (const part of String(entry).split(",")) {
        const cleaned = part.trim().toLowerCase();
        if (cleaned) allowedHosts.add(cleaned);
      }
    }
  };
  addHosts(hostHeader);
  addHosts(forwardedHostHeader);
  if (appUrl && appUrl.trim()) {
    try {
      const appHost = new URL(appUrl.trim()).host.toLowerCase();
      if (appHost) allowedHosts.add(appHost);
    } catch {
    }
  }
  if (allowedHosts.size === 0) return false;
  return allowedHosts.has(parsedOriginHost);
}
var MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf"
};
function resolveSafeUploadFilename(mimeType) {
  const ext = MIME_TO_EXT[String(mimeType || "").toLowerCase()];
  if (!ext) return null;
  return `nss_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
}

// serverCmsStore.ts
import crypto2 from "crypto";
import fs from "fs";
import path from "path";
var ALLOWED_SITE_CONTENT_KEYS = /* @__PURE__ */ new Set([
  "settings",
  "statistics",
  "contactInfo",
  "legal",
  "heroSlides",
  "objectives",
  "collaborators",
  "professorMessages",
  "storeSettings",
  "serviceHoursRules"
]);
var PUBLIC_CMS_COLLECTIONS = /* @__PURE__ */ new Set([
  "activities",
  "events",
  "notices",
  "latestUpdates",
  "galleryAlbums",
  "galleryItems",
  "achievements",
  "teamMembers",
  "blogPosts",
  "faqs",
  "merchandiseProducts"
]);
var ALL_CMS_COLLECTIONS = /* @__PURE__ */ new Set([
  ...PUBLIC_CMS_COLLECTIONS,
  "merchandiseOrders",
  "merchandiseOrderTrackers",
  "certificates",
  "certificateVerifications",
  "bloodDonors",
  "contactMessages",
  "volunteers",
  "publicVolunteerHours",
  "attendance",
  "hourAuditLogs",
  "certificateTemplates",
  "eventRegistrations"
]);
function resolveEnvSigningSecret(projectId) {
  return resolveStatelessSigningSecret({
    sessionSecret: process.env.SESSION_SECRET,
    portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
    tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
    superadminPassword: process.env.SUPERADMIN_PASSWORD,
    superadminEmail: process.env.SUPERADMIN_EMAIL,
    projectId
  });
}
function createEmptyCollections() {
  const emptyCollections = {};
  for (const col of ALL_CMS_COLLECTIONS) {
    emptyCollections[col] = [];
  }
  return emptyCollections;
}
function normalizeLoadedRbacConfig(raw, envSigningSecret, fallbackSigningSecret) {
  const persistedSecret = raw && typeof raw.tokenSigningSecret === "string" && raw.tokenSigningSecret.length >= 64 ? raw.tokenSigningSecret : null;
  const secret = envSigningSecret || persistedSecret || (fallbackSigningSecret && fallbackSigningSecret.length >= 64 ? fallbackSigningSecret : crypto2.randomBytes(32).toString("hex"));
  return {
    hasPersistedSecret: Boolean(persistedSecret),
    config: {
      tokenSigningSecret: secret,
      superadminSetup: raw?.superadminSetup || null,
      adminAccounts: Array.isArray(raw?.adminAccounts) ? raw.adminAccounts : [],
      adminPermissions: normalizeAdminPermissionMap(
        raw?.adminPermissions,
        DEFAULT_ADMIN_PERMISSIONS
      ),
      updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}
function normalizeLoadedCmsStore(raw) {
  const mergedCols = createEmptyCollections();
  if (raw?.collections && typeof raw.collections === "object") {
    for (const col of ALL_CMS_COLLECTIONS) {
      if (Array.isArray(raw.collections[col])) {
        mergedCols[col] = raw.collections[col];
      }
    }
  }
  return {
    siteContent: raw?.siteContent && typeof raw.siteContent === "object" ? raw.siteContent : {},
    collections: mergedCols,
    deletedIds: raw?.deletedIds && typeof raw.deletedIds === "object" ? raw.deletedIds : {},
    razorpayOverride: raw?.razorpayOverride && typeof raw.razorpayOverride.keyId === "string" && typeof raw.razorpayOverride.keySecret === "string" ? raw.razorpayOverride : null,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
  };
}
function normalizeLoadedCoordinatorHours(raw) {
  const entries = Array.isArray(raw?.entries) ? raw.entries.map((item) => {
    const check = validateCoordinatorRowInput(item || {});
    if (!check.ok) return null;
    return {
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 64) : `coord_${crypto2.randomBytes(6).toString("hex")}`,
      ...check.value,
      updatedAt: typeof item.updatedAt === "string" && item.updatedAt.trim() ? item.updatedAt.trim().slice(0, 40) : (/* @__PURE__ */ new Date()).toISOString()
    };
  }).filter((x) => x !== null) : [];
  return {
    entries,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : ""
  };
}
function normalizeLoadedVisitorAnalytics(raw) {
  if (!raw || typeof raw !== "object") {
    return createEmptyVisitorAnalytics();
  }
  return {
    totalVisits: Math.max(0, Number(raw.totalVisits || 0)),
    uniqueVisitors: Math.max(0, Number(raw.uniqueVisitors || 0)),
    lastVisitAt: typeof raw.lastVisitAt === "string" ? raw.lastVisitAt : null,
    knownVisitorIds: Array.isArray(raw.knownVisitorIds) ? raw.knownVisitorIds.map(String) : [],
    daily: raw.daily && typeof raw.daily === "object" ? raw.daily : {}
  };
}
async function safeWriteJsonFile(targetPath, snapshot) {
  const dir = path.dirname(targetPath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp`;
  try {
    await fs.promises.writeFile(tmpPath, snapshot, "utf8");
    await fs.promises.rename(tmpPath, targetPath);
  } catch {
    await fs.promises.writeFile(targetPath, snapshot, "utf8");
  }
}
function createStoreManager(dataDir, options = {}) {
  const isVercel = options.isVercel ?? (Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV));
  const unifiedJsonPath = options.unifiedJsonPath || (isVercel ? "/tmp/nss-data.json" : null);
  const rbacFilePath = path.join(dataDir, "rbac-config.json");
  const cmsFilePath = path.join(dataDir, "cms-store.json");
  const coordinatorHoursFilePath = path.join(dataDir, "coordinator-hours.json");
  const analyticsFilePath = path.join(dataDir, "visitor-analytics.json");
  const uploadsDir = isVercel ? "/tmp/nss-uploads" : path.join(dataDir, "uploads");
  const inMemoryUploads = /* @__PURE__ */ new Map();
  const readJsonIfExists = (filePath) => {
    try {
      if (!fs.existsSync(filePath)) return null;
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return null;
    }
  };
  const resolveLegacyFile = (filename) => {
    const primary = path.join(dataDir, filename);
    try {
      if (fs.existsSync(primary)) return primary;
    } catch {
    }
    if (options.seedDataDir) {
      const seeded = path.join(options.seedDataDir, filename);
      try {
        if (fs.existsSync(seeded)) return seeded;
      } catch {
      }
    }
    return null;
  };
  const envSigningSecret = resolveEnvSigningSecret(options.projectId);
  const unifiedSnapshot = unifiedJsonPath ? readJsonIfExists(unifiedJsonPath) : null;
  const rawRbac = unifiedSnapshot?.rbacConfig || (() => {
    const p = resolveLegacyFile("rbac-config.json");
    return p ? readJsonIfExists(p) : null;
  })();
  const { config: rbacConfig, hasPersistedSecret } = normalizeLoadedRbacConfig(
    rawRbac,
    envSigningSecret,
    options.fallbackSigningSecret
  );
  if (!unifiedJsonPath && !envSigningSecret && !hasPersistedSecret && !isVercel && !options.fallbackSigningSecret) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(rbacFilePath, JSON.stringify(rbacConfig), "utf8");
    } catch {
    }
  }
  const rawCms = unifiedSnapshot?.cmsStore || (() => {
    const p = resolveLegacyFile("cms-store.json");
    return p ? readJsonIfExists(p) : null;
  })();
  const cmsStore = normalizeLoadedCmsStore(rawCms);
  const rawCoordinatorHours = unifiedSnapshot?.coordinatorHours || (() => {
    const p = resolveLegacyFile("coordinator-hours.json");
    return p ? readJsonIfExists(p) : null;
  })();
  const coordinatorHours = normalizeLoadedCoordinatorHours(rawCoordinatorHours);
  const rawVisitorAnalytics = unifiedSnapshot?.visitorAnalytics || (() => {
    const p = resolveLegacyFile("visitor-analytics.json");
    return p ? readJsonIfExists(p) : null;
  })();
  const visitorAnalytics = normalizeLoadedVisitorAnalytics(rawVisitorAnalytics);
  let unifiedQueue = Promise.resolve();
  let rbacQueue = Promise.resolve();
  let cmsQueue = Promise.resolve();
  let coordinatorHoursQueue = Promise.resolve();
  let analyticsQueue = Promise.resolve();
  const persistUnifiedSnapshot = () => {
    if (!unifiedJsonPath) return Promise.resolve();
    const unifiedData = {
      rbacConfig,
      cmsStore,
      coordinatorHours,
      visitorAnalytics,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const snapshot = JSON.stringify(unifiedData);
    unifiedQueue = unifiedQueue.then(() => safeWriteJsonFile(unifiedJsonPath, snapshot)).catch((err) => {
      console.warn("Unified JSON store write skipped (using in-memory fallback):", err);
    });
    return unifiedQueue;
  };
  const persistRbac = () => {
    rbacConfig.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(rbacConfig);
    rbacQueue = rbacQueue.then(() => safeWriteJsonFile(rbacFilePath, snapshot)).catch((err) => console.error("Failed to persist RBAC config:", err));
    return rbacQueue;
  };
  const persistCms = () => {
    cmsStore.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(cmsStore);
    cmsQueue = cmsQueue.then(() => safeWriteJsonFile(cmsFilePath, snapshot)).catch((err) => console.error("Failed to persist CMS store:", err));
    return cmsQueue;
  };
  const persistCoordinatorHours2 = () => {
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(coordinatorHours);
    coordinatorHoursQueue = coordinatorHoursQueue.then(() => safeWriteJsonFile(coordinatorHoursFilePath, snapshot)).catch((err) => console.error("Failed to persist coordinator hours store:", err));
    return coordinatorHoursQueue;
  };
  const persistVisitorAnalytics = () => {
    if (unifiedJsonPath) {
      return persistUnifiedSnapshot();
    }
    const snapshot = JSON.stringify(visitorAnalytics);
    analyticsQueue = analyticsQueue.then(() => safeWriteJsonFile(analyticsFilePath, snapshot)).catch((err) => console.error("Failed to persist visitor analytics:", err));
    return analyticsQueue;
  };
  const upsertCollectionItem = (collectionName, id, payload) => {
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      throw new Error(`Unsupported collection: ${collectionName}`);
    }
    const list = cmsStore.collections[collectionName] || [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const cleanId = id && /^[a-zA-Z0-9_-]{1,128}$/.test(id.trim()) ? id.trim() : `${collectionName.slice(0, 4)}_${Date.now().toString(36)}_${crypto2.randomBytes(4).toString("hex")}`;
    const idx = list.findIndex((item) => item.id === cleanId);
    let saved;
    if (idx >= 0) {
      saved = {
        ...list[idx],
        ...payload,
        id: cleanId,
        updatedAt: nowIso
      };
      list[idx] = saved;
    } else {
      saved = {
        ...payload,
        id: cleanId,
        createdAt: payload.createdAt || nowIso,
        updatedAt: nowIso
      };
      list.unshift(saved);
    }
    cmsStore.collections[collectionName] = list;
    if (Array.isArray(cmsStore.deletedIds[collectionName])) {
      cmsStore.deletedIds[collectionName] = cmsStore.deletedIds[collectionName].filter(
        (delId) => delId !== cleanId
      );
    }
    return saved;
  };
  const deleteCollectionItem = (collectionName, id) => {
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      throw new Error(`Unsupported collection: ${collectionName}`);
    }
    const cleanId = id.trim();
    if (!cleanId) return;
    const list = cmsStore.collections[collectionName] || [];
    cmsStore.collections[collectionName] = list.filter((item) => item.id !== cleanId);
    const deleted = new Set(cmsStore.deletedIds[collectionName] || []);
    deleted.add(cleanId);
    cmsStore.deletedIds[collectionName] = Array.from(deleted);
  };
  const saveUploadedFile = async (filename, buffer) => {
    const safeName = path.basename(filename);
    inMemoryUploads.set(safeName, buffer);
    try {
      await fs.promises.mkdir(uploadsDir, { recursive: true });
      await fs.promises.writeFile(path.join(uploadsDir, safeName), buffer);
    } catch (err) {
      console.warn("Upload disk write skipped (using in-memory fallback):", err);
    }
    return `/uploads/${safeName}`;
  };
  const readUploadedFile = (filename) => {
    const safeName = path.basename(filename);
    const targetPath = path.join(uploadsDir, safeName);
    try {
      if (fs.existsSync(targetPath)) {
        return fs.readFileSync(targetPath);
      }
    } catch {
    }
    return inMemoryUploads.get(safeName) || null;
  };
  return {
    uploadsDir,
    unifiedJsonPath,
    rbacConfig,
    cmsStore,
    coordinatorHours,
    visitorAnalytics,
    persistRbac,
    persistCms,
    persistCoordinatorHours: persistCoordinatorHours2,
    persistVisitorAnalytics,
    upsertCollectionItem,
    deleteCollectionItem,
    saveUploadedFile,
    readUploadedFile
  };
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var APP_ROOT = fs2.existsSync(path2.resolve(__dirname, "firebase-applet-config.json")) ? __dirname : fs2.existsSync(path2.resolve(__dirname, "..", "firebase-applet-config.json")) ? path2.resolve(__dirname, "..") : process.cwd();
var PORT = Number(process.env.PORT) || 3e3;
var HOST = "0.0.0.0";
var VALID_ACTIONS = /* @__PURE__ */ new Set([
  "blood_donor",
  "contact",
  "verify_certificate",
  "admin_login",
  "admin_password_reset",
  "merchandise_order",
  "track_order",
  "hours_action",
  "lookup_hours"
]);
var limiter = new SlidingWindowRateLimiter();
function loadFirebaseAppletConfig() {
  const envProjectId = String(
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || ""
  ).trim();
  const envDatabaseId = String(
    process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || ""
  ).trim();
  const candidates = [
    path2.resolve(APP_ROOT, "firebase-applet-config.json"),
    path2.resolve(__dirname, "firebase-applet-config.json"),
    path2.resolve(__dirname, "..", "firebase-applet-config.json"),
    path2.resolve(process.cwd(), "firebase-applet-config.json")
  ];
  for (const configPath of candidates) {
    try {
      if (!fs2.existsSync(configPath)) continue;
      const raw = JSON.parse(fs2.readFileSync(configPath, "utf8"));
      return {
        projectId: raw.projectId || envProjectId,
        databaseId: raw.firestoreDatabaseId || envDatabaseId || "(default)"
      };
    } catch {
    }
  }
  return {
    projectId: envProjectId,
    databaseId: envDatabaseId || "(default)"
  };
}
var { projectId: FIREBASE_PROJECT_ID, databaseId: FIREBASE_DATABASE_ID } = loadFirebaseAppletConfig();
var DEFAULT_BOOTSTRAP_EMAIL = (process.env.VITE_BOOTSTRAP_SUPER_ADMIN_EMAIL || "manoharshpatrakhurd02@gmail.com").trim().toLowerCase();
var DEFAULT_SERVER_STORE_SETTINGS = {
  storeEnabled: true,
  testMode: true,
  codEnabled: true,
  shippingFeeINR: 0,
  freeShippingThresholdINR: 499,
  supportEmail: "",
  supportPhone: ""
};
function decodeFirestoreValue(val) {
  if (!val || typeof val !== "object") return void 0;
  if ("stringValue" in val) return val.stringValue ?? "";
  if ("integerValue" in val) return Number(val.integerValue ?? 0);
  if ("doubleValue" in val) return Number(val.doubleValue ?? 0);
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("arrayValue" in val) {
    return (val.arrayValue?.values || []).map((entry) => decodeFirestoreValue(entry));
  }
  if ("mapValue" in val) {
    const out = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return void 0;
}
function decodeFirestoreFields(fields) {
  if (!fields) return {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}
function isVercelRuntime() {
  return Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV);
}
var BUNDLED_DATA_DIR = path2.resolve(APP_ROOT, ".data");
function resolveRuntimeDataDir() {
  const customDir = String(process.env.NSS_DATA_DIR || "").trim();
  if (customDir) {
    return path2.resolve(customDir);
  }
  if (isVercelRuntime()) {
    return os.tmpdir() || "/tmp";
  }
  return BUNDLED_DATA_DIR;
}
function resolveServerlessFallbackSecret() {
  const envDerived = resolveStatelessSigningSecret({
    sessionSecret: process.env.SESSION_SECRET,
    portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
    tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
    superadminPassword: process.env.SUPERADMIN_PASSWORD,
    superadminEmail: process.env.SUPERADMIN_EMAIL,
    projectId: FIREBASE_PROJECT_ID
  });
  if (envDerived) return envDerived;
  if (!isVercelRuntime()) return void 0;
  const seedMaterial = [
    process.env.RAZORPAY_KEY_SECRET || "",
    process.env.VERCEL_PROJECT_ID || "",
    process.env.VERCEL_URL || "",
    FIREBASE_PROJECT_ID || ""
  ].join("|");
  return crypto3.createHmac("sha256", "nss-gec-godda-serverless-token-key-v1").update(seedMaterial).digest("hex");
}
function resolveEffectiveAppUrl() {
  const explicit = String(process.env.APP_URL || "").trim();
  if (explicit) return explicit;
  const prodDomain = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || "").trim();
  if (prodDomain) return `https://${prodDomain}`;
  const vercelUrl = String(process.env.VERCEL_URL || "").trim();
  if (vercelUrl) return `https://${vercelUrl}`;
  return void 0;
}
var ANALYTICS_DATA_DIR = resolveRuntimeDataDir();
var storeMgr = createStoreManager(ANALYTICS_DATA_DIR, {
  fallbackSigningSecret: resolveServerlessFallbackSecret(),
  seedDataDir: BUNDLED_DATA_DIR,
  projectId: FIREBASE_PROJECT_ID,
  isVercel: isVercelRuntime(),
  unifiedJsonPath: isVercelRuntime() ? String(process.env.NSS_VERCEL_DATA_FILE || "/tmp/nss-data.json").trim() || "/tmp/nss-data.json" : void 0
});
function getPortalTokenSigningSecret() {
  return resolveStatelessSigningSecret({
    sessionSecret: process.env.SESSION_SECRET,
    portalTokenSecret: process.env.PORTAL_TOKEN_SECRET,
    tokenSigningSecret: process.env.TOKEN_SIGNING_SECRET,
    superadminPassword: process.env.SUPERADMIN_PASSWORD,
    superadminEmail: process.env.SUPERADMIN_EMAIL,
    projectId: FIREBASE_PROJECT_ID
  }) || storeMgr.rbacConfig.tokenSigningSecret;
}
async function fetchPublicStoreSettings() {
  let merged = { ...DEFAULT_SERVER_STORE_SETTINGS };
  if (FIREBASE_PROJECT_ID) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/storeSettings`;
      const resp = await fetch(url);
      if (resp.ok) {
        const docJson = await resp.json();
        const decoded = decodeFirestoreFields(docJson.fields);
        const data = decoded.data && typeof decoded.data === "object" ? decoded.data : {};
        merged = { ...merged, ...data };
      }
    } catch {
    }
  }
  const serverOverride = storeMgr.cmsStore.siteContent.storeSettings;
  if (serverOverride && typeof serverOverride === "object") {
    merged = { ...merged, ...serverOverride };
  }
  return merged;
}
function toMerchProductFromFields(id, fields) {
  return {
    id,
    slug: String(fields.slug || id),
    name: String(fields.name || ""),
    nameHi: typeof fields.nameHi === "string" ? fields.nameHi : void 0,
    category: String(fields.category || "Apparel"),
    description: String(fields.description || ""),
    descriptionHi: typeof fields.descriptionHi === "string" ? fields.descriptionHi : void 0,
    images: Array.isArray(fields.images) ? fields.images.map(String) : [],
    priceINR: Number(fields.priceINR || 0),
    sizes: Array.isArray(fields.sizes) ? fields.sizes.map(String) : ["Free Size"],
    colors: Array.isArray(fields.colors) ? fields.colors.map(String) : ["Official Navy"],
    variantStock: fields.variantStock && typeof fields.variantStock === "object" ? fields.variantStock : void 0,
    totalStock: Number(fields.totalStock || 0),
    active: fields.active === true,
    featured: Boolean(fields.featured),
    allowCod: Boolean(fields.allowCod),
    badgeText: typeof fields.badgeText === "string" ? fields.badgeText : void 0
  };
}
async function fetchPublicActiveProducts(productIds) {
  const result = /* @__PURE__ */ new Map();
  if (productIds.length === 0) return result;
  const uniqueIds = [...new Set(productIds.filter((id) => /^[a-zA-Z0-9_-]{1,80}$/.test(id)))].slice(0, 30);
  const deletedSet = new Set(storeMgr.cmsStore.deletedIds.merchandiseProducts || []);
  const serverProducts = storeMgr.cmsStore.collections.merchandiseProducts || [];
  if (FIREBASE_PROJECT_ID) {
    await Promise.all(
      uniqueIds.map(async (id) => {
        if (deletedSet.has(id)) return;
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/merchandiseProducts/${encodeURIComponent(id)}`;
          const resp = await fetch(url);
          if (!resp.ok) return;
          const docJson = await resp.json();
          const fields = decodeFirestoreFields(docJson.fields);
          if (fields.active !== true) return;
          result.set(id, toMerchProductFromFields(id, fields));
        } catch {
        }
      })
    );
  }
  for (const id of uniqueIds) {
    if (deletedSet.has(id)) {
      result.delete(id);
      continue;
    }
    const localProd = serverProducts.find((p) => p.id === id);
    if (localProd) {
      if (localProd.active === true) {
        result.set(id, toMerchProductFromFields(id, localProd));
      } else {
        result.delete(id);
      }
    }
  }
  return result;
}
async function fetchPublicServiceHoursRules() {
  let base = {};
  if (FIREBASE_PROJECT_ID) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/siteContent/serviceHoursRules`;
      const resp = await fetch(url);
      if (resp.ok) {
        const docJson = await resp.json();
        const decoded = decodeFirestoreFields(docJson.fields);
        if (decoded.data && typeof decoded.data === "object") {
          base = decoded.data;
        }
      }
    } catch {
    }
  }
  const serverRules = storeMgr.cmsStore.siteContent.serviceHoursRules;
  if (serverRules && typeof serverRules === "object") {
    base = { ...base, ...serverRules };
  }
  return normalizeServiceHoursRules(base);
}
async function fetchPublicEventBounds(eventId) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(eventId)) return null;
  const deletedSet = new Set(storeMgr.cmsStore.deletedIds.events || []);
  if (deletedSet.has(eventId)) return null;
  const serverEvent = (storeMgr.cmsStore.collections.events || []).find((e) => e.id === eventId);
  if (serverEvent) {
    return {
      allocatedHours: serverEvent.allocatedHours !== void 0 ? Number(serverEvent.allocatedHours) : void 0,
      maxHours: serverEvent.maxHours !== void 0 ? Number(serverEvent.maxHours) : void 0
    };
  }
  if (!FIREBASE_PROJECT_ID) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/events/${encodeURIComponent(eventId)}`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const docJson = await resp.json();
    const fields = decodeFirestoreFields(docJson.fields);
    return {
      allocatedHours: fields.allocatedHours !== void 0 ? Number(fields.allocatedHours) : void 0,
      maxHours: fields.maxHours !== void 0 ? Number(fields.maxHours) : void 0
    };
  } catch {
    return null;
  }
}
var FIREBASE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedGoogleCerts = null;
async function fetchGoogleSecureTokenCerts() {
  const now = Date.now();
  if (cachedGoogleCerts && now < cachedGoogleCerts.expiresAtMs) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Firebase public verification keys (${resp.status}).`);
  }
  const certs = await resp.json();
  const cacheControl = String(resp.headers.get("cache-control") || "");
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAtMs: now + maxAgeSec * 1e3
  };
  return certs;
}
async function verifyFirebaseIdTokenWithPublicCerts(idToken, projectId) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error("Malformed Firebase ID token.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("Unsupported Firebase ID token header.");
  }
  const certs = await fetchGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error("Unknown Firebase signing key identifier.");
  }
  const verifier = crypto3.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, "base64url"));
  if (!signatureValid) {
    throw new Error("Invalid Firebase ID token signature.");
  }
  const payload = JSON.parse(
    Buffer.from(payloadB64, "base64url").toString("utf8")
  );
  const nowSec = Math.floor(Date.now() / 1e3);
  const exp = Number(payload.exp);
  const iat = Number(payload.iat);
  const authTime = payload.auth_time !== void 0 ? Number(payload.auth_time) : iat;
  if (!Number.isFinite(exp) || exp <= nowSec) {
    throw new Error("Firebase ID token expired.");
  }
  if (!Number.isFinite(iat) || iat > nowSec + 300) {
    throw new Error("Firebase ID token issued in the future.");
  }
  if (Number.isFinite(authTime) && authTime > nowSec + 300) {
    throw new Error("Firebase ID token auth_time invalid.");
  }
  if (payload.aud !== projectId) {
    throw new Error("Firebase ID token audience mismatch.");
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error("Firebase ID token issuer mismatch.");
  }
  if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) {
    throw new Error("Firebase ID token missing valid subject.");
  }
  return {
    ...payload,
    uid: payload.sub,
    sub: payload.sub,
    email: typeof payload.email === "string" ? payload.email : void 0,
    email_verified: Boolean(payload.email_verified),
    role: typeof payload.role === "string" ? payload.role : void 0
  };
}
async function verifyFirebaseIdToken(token) {
  if (!FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID === "remixed-project-id") {
    throw new Error("Firebase projectId is not configured.");
  }
  try {
    const [{ getApp, getApps, initializeApp }, { getAuth }] = await Promise.all([
      import("firebase-admin/app"),
      import("firebase-admin/auth")
    ]);
    const app = getApps().length ? getApp() : initializeApp({ projectId: FIREBASE_PROJECT_ID });
    const decoded = await getAuth(app).verifyIdToken(token);
    return {
      ...decoded,
      uid: decoded.uid,
      sub: decoded.sub,
      email: decoded.email,
      email_verified: decoded.email_verified,
      role: typeof decoded.role === "string" ? decoded.role : void 0
    };
  } catch (err) {
    const code = err?.code;
    const msg = err instanceof Error ? err.message : String(err);
    const isEsmLoaderError = code === "ERR_REQUIRE_ESM" || msg.includes("ERR_REQUIRE_ESM") || msg.includes("require() of ES Module");
    if (!isEsmLoaderError) {
      throw err;
    }
    return verifyFirebaseIdTokenWithPublicCerts(token, FIREBASE_PROJECT_ID);
  }
}
function timingSafeSecretEqual(candidate, expected) {
  const hashA = crypto3.createHash("sha256").update(candidate).digest();
  const hashB = crypto3.createHash("sha256").update(expected).digest();
  return crypto3.timingSafeEqual(hashA, hashB);
}
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  return token.length > 20 ? token : null;
}
function isCompressibleContentType(contentType) {
  return /^(text\/|application\/(json|javascript|xml|xhtml\+xml)|image\/svg\+xml)/i.test(contentType);
}
function gzipResponseMiddleware(req, res, next) {
  if (isVercelRuntime()) {
    next();
    return;
  }
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (!acceptEncoding.includes("gzip")) {
    next();
    return;
  }
  const originalSend = res.send.bind(res);
  res.send = ((body) => {
    if (res.headersSent || res.getHeader("Content-Encoding")) {
      return originalSend(body);
    }
    const contentType = String(res.getHeader("Content-Type") || "");
    let buffer = null;
    if (typeof body === "string") {
      buffer = Buffer.from(body, "utf8");
    } else if (Buffer.isBuffer(body)) {
      buffer = body;
    }
    if (buffer && buffer.length >= 1024 && (!contentType || isCompressibleContentType(contentType))) {
      const compressed = gzipSync(buffer);
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Length", String(compressed.length));
      return originalSend(compressed);
    }
    return originalSend(body);
  });
  next();
}
function resolveClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  const fwdIp = Array.isArray(fwd) ? String(fwd[0] || "").trim() : typeof fwd === "string" ? fwd.split(",")[0]?.trim() || "" : "";
  if (fwdIp) return fwdIp;
  const realIp = String(
    req.headers["x-real-ip"] || req.headers["x-vercel-forwarded-for"] || ""
  ).split(",")[0]?.trim();
  if (realIp) return realIp;
  const socketAddr = req.socket?.remoteAddress;
  if (socketAddr) {
    try {
      return req.ip || socketAddr;
    } catch {
      return socketAddr;
    }
  }
  return "unknown";
}
function isRequestHttps(req) {
  if (String(req.headers["x-forwarded-proto"] || "").includes("https")) {
    return true;
  }
  if (req.socket?.encrypted) {
    return true;
  }
  try {
    return Boolean(req.socket && req.secure);
  } catch {
    return false;
  }
}
var sessionLastTrackedMap = /* @__PURE__ */ new Map();
var visitorAnalyticsState = storeMgr.visitorAnalytics;
function scheduleAnalyticsPersist() {
  void storeMgr.persistVisitorAnalytics();
}
var coordinatorHoursStore = storeMgr.coordinatorHours;
function persistCoordinatorHours() {
  return storeMgr.persistCoordinatorHours();
}
function makeCoordinatorEntryId() {
  return `coord_${Date.now().toString(36)}_${crypto3.randomBytes(4).toString("hex")}`;
}
function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}
function getSuperadminEnvCredentials() {
  return {
    envEmail: String(process.env.SUPERADMIN_EMAIL || "").trim(),
    envPassword: String(process.env.SUPERADMIN_PASSWORD || "").trim()
  };
}
function getActiveSuperadminPolicy() {
  const { envEmail, envPassword } = getSuperadminEnvCredentials();
  return resolveSuperadminPolicy({
    envEmail,
    envPassword,
    setupRecord: storeMgr.rbacConfig.superadminSetup
  });
}
function setPortalSessionCookie(req, res, token) {
  const isHttps = isRequestHttps(req);
  const maxAgeSec = Math.floor(PORTAL_TOKEN_TTL_MS / 1e3);
  const cookieAttrs = isHttps ? `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned` : `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
  res.setHeader("Set-Cookie", cookieAttrs);
}
function clearPortalSessionCookie(req, res) {
  const isHttps = isRequestHttps(req);
  const cookieAttrs = isHttps ? `${PORTAL_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned` : `${PORTAL_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
  res.setHeader("Set-Cookie", cookieAttrs);
}
function extractPortalSession(req) {
  const bearer = extractBearerToken(req);
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[PORTAL_SESSION_COOKIE_NAME] || null;
  const candidateToken = bearer || cookieToken;
  if (!candidateToken) return null;
  const verified = verifyPortalToken({
    token: candidateToken,
    signingSecret: getPortalTokenSigningSecret()
  });
  if (!verified.valid) return null;
  const { role, sub, exp } = verified.payload;
  if (role === "superadmin") {
    const policy = getActiveSuperadminPolicy();
    if (!policy.configured || !policy.email || normalizeEmail(sub) !== policy.email) {
      return null;
    }
    return {
      role: "superadmin",
      subject: policy.email,
      displayName: "Superadmin",
      expiresAt: new Date(exp).toISOString()
    };
  }
  if (role === "admin") {
    if (verified.payload.adminId) {
      return {
        role: "admin",
        subject: verified.payload.adminId,
        displayName: verified.payload.displayName || verified.payload.adminId,
        adminRecordId: sub,
        tokenPermissions: verified.payload.permissions,
        expiresAt: new Date(exp).toISOString()
      };
    }
    const acc = storeMgr.rbacConfig.adminAccounts.find(
      (a) => a.id === sub || normalizeAdminId(a.adminId) === normalizeAdminId(sub)
    );
    if (acc && !acc.disabled) {
      return {
        role: "admin",
        subject: acc.adminId,
        displayName: acc.displayName,
        adminRecordId: acc.id,
        expiresAt: new Date(exp).toISOString()
      };
    }
    return null;
  }
  return null;
}
function requirePortalRoles(req, res, allowedRoles) {
  res.setHeader("Cache-Control", "no-store");
  const hasBearer = Boolean(extractBearerToken(req));
  const hasCustomPortalHeader = req.headers["x-nss-portal"] === "1";
  if (!hasBearer && !hasCustomPortalHeader && req.method !== "GET" && req.method !== "HEAD" && !isSameOriginSafe(
    req.headers.origin,
    req.headers.host,
    req.headers["x-forwarded-host"],
    resolveEffectiveAppUrl()
  )) {
    res.status(403).json({ error: "Cross-origin mutation blocked." });
    return null;
  }
  const session = extractPortalSession(req);
  const decision = authorizeRoleAccess(session?.role ?? null, allowedRoles);
  if (decision === "unauthenticated") {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return null;
  }
  if (decision === "forbidden") {
    res.status(403).json({
      error: "Access denied: Superadmin privileges are required for this action."
    });
    return null;
  }
  return session;
}
function requireSuperadmin(req, res) {
  return requirePortalRoles(req, res, ["superadmin"]);
}
function requireAdminOrSuperadmin(req, res) {
  return requirePortalRoles(req, res, ["admin", "superadmin"]);
}
function resolveSessionEffectivePermissions(session) {
  if (session.role === "superadmin") {
    return { ...DEFAULT_ADMIN_PERMISSIONS };
  }
  if (session.tokenPermissions) {
    return normalizeAdminPermissionMap(session.tokenPermissions, DEFAULT_ADMIN_PERMISSIONS);
  }
  const acc = storeMgr.rbacConfig.adminAccounts.find(
    (a) => session.adminRecordId && a.id === session.adminRecordId || normalizeAdminId(a.adminId) === normalizeAdminId(session.subject)
  );
  return resolveEffectiveAdminPermissions(
    storeMgr.rbacConfig.adminPermissions,
    acc?.permissionOverrides
  );
}
function requireAdminSectionPermission(session, res, permissionKey) {
  if (session.role === "superadmin") return true;
  const perms = resolveSessionEffectivePermissions(session);
  if (!perms[permissionKey]) {
    res.status(403).json({
      error: `Access denied: "${getPermissionLabel(permissionKey)}" editing is disabled for your Admin account.`,
      lockedPermission: permissionKey
    });
    return false;
  }
  return true;
}
function resolveRazorpayCredentials() {
  const envId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const envSecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (envId && envSecret) {
    return { keyId: envId, keySecret: envSecret, source: "env" };
  }
  const ov = storeMgr.cmsStore.razorpayOverride;
  if (ov && ov.keyId.trim() && ov.keySecret.trim()) {
    return { keyId: ov.keyId.trim(), keySecret: ov.keySecret.trim(), source: "override" };
  }
  return { keyId: "", keySecret: "", source: "none" };
}
async function fetchFirestoreDocWithToken(docPath, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/${docPath}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` }
  });
  if (resp.status === 404) {
    return { exists: false, fields: {} };
  }
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Firestore read denied (${resp.status}) on ${docPath}: ${errText}`);
  }
  const docJson = await resp.json();
  return {
    exists: true,
    fields: decodeFirestoreFields(docJson.fields)
  };
}
async function fetchFirestoreAdminAccessProfile(params) {
  const emptyFallback = {
    exists: false,
    fields: {}
  };
  const [adminRoleDoc, adminAccountDoc, globalPermsDoc] = await Promise.all([
    fetchFirestoreDocWithToken(`admins/${encodeURIComponent(params.uid)}`, params.idToken),
    fetchFirestoreDocWithToken(`adminAccounts/${encodeURIComponent(params.uid)}`, params.idToken).catch(
      () => emptyFallback
    ),
    fetchFirestoreDocWithToken("adminSettings/globalPermissions", params.idToken).catch(
      () => emptyFallback
    )
  ]);
  if (!adminRoleDoc.exists) {
    return {
      authorized: false,
      disabled: false,
      role: "admin",
      adminId: "",
      displayName: "",
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: "Invalid Admin ID or account does not have Administrator privileges."
    };
  }
  const role = String(adminRoleDoc.fields.role || "");
  if (role !== "admin" && role !== "super_admin") {
    return {
      authorized: false,
      disabled: false,
      role: "admin",
      adminId: "",
      displayName: "",
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: "Administrator privileges are not assigned to this account."
    };
  }
  if (role === "admin" && !adminAccountDoc.exists) {
    return {
      authorized: false,
      disabled: false,
      role: "admin",
      adminId: "",
      displayName: "",
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: "Admin profile not found in Firestore. Contact Superadmin."
    };
  }
  if (adminAccountDoc.exists && adminAccountDoc.fields.disabled === true) {
    return {
      authorized: false,
      disabled: true,
      role: role === "super_admin" ? "super_admin" : "admin",
      adminId: String(adminAccountDoc.fields.adminId || ""),
      displayName: String(adminAccountDoc.fields.displayName || ""),
      effectivePermissions: { ...DEFAULT_ADMIN_PERMISSIONS },
      error: "Invalid Admin ID, account disabled, or wrong passcode."
    };
  }
  const globalPerms = globalPermsDoc.exists ? normalizeAdminPermissionMap(globalPermsDoc.fields.permissions, DEFAULT_ADMIN_PERMISSIONS) : { ...DEFAULT_ADMIN_PERMISSIONS };
  const overrides = adminAccountDoc.exists ? normalizeAdminPermissionOverrides(adminAccountDoc.fields.permissionOverrides) : {};
  const effectivePermissions = role === "super_admin" && !adminAccountDoc.exists ? { ...DEFAULT_ADMIN_PERMISSIONS } : resolveEffectiveAdminPermissions(globalPerms, overrides);
  const resolvedAdminId = normalizeAdminId(String(adminAccountDoc.fields.adminId || params.requestedAdminId || "")) || params.email || params.uid;
  const resolvedDisplayName = String(adminAccountDoc.fields.displayName || "").trim() || resolvedAdminId;
  return {
    authorized: true,
    disabled: false,
    role: role === "super_admin" ? "super_admin" : "admin",
    adminId: resolvedAdminId,
    displayName: resolvedDisplayName,
    effectivePermissions
  };
}
async function resolveVerifiedStaffRole(uid, email, idToken) {
  if (!FIREBASE_PROJECT_ID) return null;
  try {
    const adminUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/admins/${encodeURIComponent(uid)}`;
    const resp = await fetch(adminUrl, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (resp.ok) {
      const docJson = await resp.json();
      const fields = decodeFirestoreFields(docJson.fields);
      const role = fields.role;
      if (role === "super_admin" || role === "admin" || role === "programme_officer") {
        return role;
      }
    }
    if (email.toLowerCase() === DEFAULT_BOOTSTRAP_EMAIL) {
      const lockUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/system/superAdminSetup`;
      const lockResp = await fetch(lockUrl, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      if (!lockResp.ok) {
        return "super_admin";
      }
    }
    return null;
  } catch {
    return null;
  }
}
function normalizeVercelRewritePath(req) {
  const rawUrl = req.url || "/";
  if (!rawUrl.includes("__vercel_path=")) return;
  try {
    const parsed = new URL(rawUrl, "http://localhost");
    const vercelPath = parsed.searchParams.get("__vercel_path");
    if (vercelPath) {
      const safePath = vercelPath.startsWith("/") ? vercelPath : `/${vercelPath}`;
      const isAllowedTarget = safePath === "/api" || safePath.startsWith("/api/") || safePath.startsWith("/uploads/") || safePath === "/robots.txt" || safePath === "/sitemap.xml";
      if (isAllowedTarget) {
        parsed.searchParams.delete("__vercel_path");
        const qs = parsed.searchParams.toString();
        req.url = qs ? `${safePath}?${qs}` : safePath;
      }
    }
  } catch {
  }
}
async function createServerApp(options = {}) {
  const includeFrontend = options.includeFrontend ?? true;
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((req, _res, next) => {
    normalizeVercelRewritePath(req);
    next();
  });
  app.use(gzipResponseMiddleware);
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    if (req.path.startsWith("/src/assets/images/")) {
      res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
    }
    next();
  });
  const smallJsonParser = express.json({ limit: "512kb" });
  const importJsonParser = express.json({ limit: "2mb" });
  const uploadJsonParser = express.json({ limit: "15mb" });
  app.use((req, res, next) => {
    const rawReq = req;
    if (rawReq._body) {
      next();
      return;
    }
    if (req.body !== void 0) {
      if (Buffer.isBuffer(req.body) || typeof req.body === "string") {
        const textBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : req.body;
        if (/json/i.test(String(req.headers["content-type"] || "")) || textBody.trim().startsWith("{")) {
          try {
            req.body = textBody.trim() ? JSON.parse(textBody) : {};
          } catch (err) {
            res.status(400).json({
              error: "Invalid JSON request body.",
              details: err instanceof Error ? err.message : String(err)
            });
            return;
          }
        }
      }
      rawReq._body = true;
      next();
      return;
    }
    if (req.path === "/api/admin/upload" || req.path === "/api/superadmin/upload") {
      uploadJsonParser(req, res, next);
      return;
    }
    if (req.path === "/api/coordinator/hours/import" || req.path === "/api/admin/hours/import") {
      importJsonParser(req, res, next);
      return;
    }
    smallJsonParser(req, res, next);
  });
  app.get("/uploads/:filename", (req, res) => {
    const rawName = String(req.params.filename || "").trim();
    if (!/^nss_[0-9]+_[a-f0-9]+\.(jpg|png|webp|pdf)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }
    const fileBuf = storeMgr.readUploadedFile(rawName);
    if (!fileBuf) {
      res.status(404).end();
      return;
    }
    const ext = path2.extname(rawName).toLowerCase();
    const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".pdf" ? "application/pdf" : "image/jpeg";
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=604800");
    res.send(fileBuf);
  });
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "nss-gec-godda-security-gateway" });
  });
  app.post("/api/security/check-submission", (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const action = body.action;
    if (!action || !VALID_ACTIONS.has(action)) {
      res.status(400).json({ allowed: false, error: "Unsupported submission action." });
      return;
    }
    const isFormSubmission = action === "blood_donor" || action === "contact";
    if (isFormSubmission) {
      const spamCheck = evaluateSpamSubmission({
        honeypot: typeof body.honeypot === "string" ? body.honeypot : "",
        formLoadedAt: typeof body.formLoadedAt === "number" ? body.formLoadedAt : void 0
      });
      if (!spamCheck.ok) {
        res.status(400).json({ allowed: false, error: spamCheck.reason });
        return;
      }
    }
    const clientIp = resolveClientIp(req);
    const policy = RATE_LIMIT_POLICIES[action];
    const bucketKey = `${action}:${clientIp}`;
    const decision = limiter.checkAndRecord(bucketKey, policy.maxRequests, policy.windowMs);
    if (!decision.allowed) {
      res.setHeader("Retry-After", String(decision.retryAfterSeconds));
      res.status(429).json({
        allowed: false,
        retryAfterSeconds: decision.retryAfterSeconds,
        error: `Too many requests from this network. Please wait ${decision.retryAfterSeconds} seconds before trying again.`
      });
      return;
    }
    res.json({
      allowed: true,
      remaining: decision.remaining
    });
  });
  app.get("/api/analytics/public-stats", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      totalVisits: visitorAnalyticsState.totalVisits,
      uniqueVisitors: visitorAnalyticsState.uniqueVisitors
    });
  });
  app.post("/api/analytics/visit", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const cookies = parseCookies(req.headers.cookie);
    const existingCookie = cookies[VISITOR_COOKIE_NAME];
    const hasValidCookie = isValidVisitorSessionId(existingCookie);
    const clientIp = resolveClientIp(req);
    if (!hasValidCookie) {
      const mintDecision = limiter.checkAndRecord(`visitor_mint:${clientIp}`, 15, 60 * 1e3);
      if (!mintDecision.allowed) {
        res.json({
          tracked: false,
          totalVisits: visitorAnalyticsState.totalVisits,
          uniqueVisitors: visitorAnalyticsState.uniqueVisitors
        });
        return;
      }
    }
    const visitorId = hasValidCookie ? existingCookie : crypto3.randomUUID().replace(/-/g, "_");
    if (!hasValidCookie) {
      const isHttps = isRequestHttps(req);
      const cookieAttrs = isHttps ? `${VISITOR_COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=None; Partitioned` : `${VISITOR_COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`;
      res.setHeader("Set-Cookie", cookieAttrs);
    }
    const result = recordVisitorSessionEvent({
      state: visitorAnalyticsState,
      visitorId,
      nowMs: Date.now(),
      sessionLastTrackedMap
    });
    if (result.tracked) {
      scheduleAnalyticsPersist();
    }
    res.json(result);
  });
  app.get("/api/analytics/admin-details", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const portalSession = extractPortalSession(req);
    if (portalSession) {
      const summary = buildVisitorAnalyticsSummary(visitorAnalyticsState);
      res.json({
        totalVisits: summary.totalVisits,
        uniqueVisitors: summary.uniqueVisitors,
        todayVisits: summary.todayVisits,
        todayUniqueVisitors: summary.todayUniqueVisitors,
        last7DaysVisits: summary.last7DaysVisits,
        lastVisitAt: summary.lastVisitAt,
        role: portalSession.role === "superadmin" ? "super_admin" : "admin",
        dailySeries: summary.dailySeries,
        metricDefinitions: {
          totalVisits: "Total deduplicated homepage sessions across all time (30-minute cooldown per session cookie prevents page-refresh inflation).",
          uniqueVisitors: "Distinct browser visitor sessions identified by privacy-safe HttpOnly token without storing raw IP addresses.",
          deduplicationWindowMinutes: 30
        }
      });
      return;
    }
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Authentication required to inspect analytics." });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified || !decoded.email) {
        res.status(403).json({ error: "Verified institutional email required." });
        return;
      }
      const staffRole = await resolveVerifiedStaffRole(decoded.uid, decoded.email, token);
      if (!staffRole) {
        res.status(403).json({ error: "Authorized unit administrator role required." });
        return;
      }
      const summary = buildVisitorAnalyticsSummary(visitorAnalyticsState);
      const isAdminOrSuper = staffRole === "super_admin" || staffRole === "admin";
      res.json({
        totalVisits: summary.totalVisits,
        uniqueVisitors: summary.uniqueVisitors,
        todayVisits: summary.todayVisits,
        todayUniqueVisitors: summary.todayUniqueVisitors,
        last7DaysVisits: summary.last7DaysVisits,
        lastVisitAt: isAdminOrSuper ? summary.lastVisitAt : null,
        role: staffRole,
        dailySeries: isAdminOrSuper ? summary.dailySeries : summary.dailySeries.slice(-7),
        metricDefinitions: {
          totalVisits: "Total deduplicated homepage sessions across all time (30-minute cooldown per session cookie prevents page-refresh inflation).",
          uniqueVisitors: "Distinct browser visitor sessions identified by privacy-safe HttpOnly token without storing raw IP addresses.",
          deduplicationWindowMinutes: 30
        }
      });
    } catch {
      res.status(401).json({ error: "Invalid or expired authentication token." });
    }
  });
  app.get("/api/admin/bootstrap-policy", (_req, res) => {
    const bootstrapKeyConfigured = Boolean((process.env.ADMIN_BOOTSTRAP_KEY || "").trim());
    res.json({
      setupKeyRequired: bootstrapKeyConfigured,
      projectId: FIREBASE_PROJECT_ID
    });
  });
  app.post("/api/admin/verify-session", async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ verified: false, error: "Missing Authorization Bearer token." });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      res.json({
        verified: true,
        uid: decoded.uid,
        email: decoded.email || "",
        emailVerified: Boolean(decoded.email_verified),
        customClaimsRole: typeof decoded.role === "string" ? decoded.role : null,
        projectId: FIREBASE_PROJECT_ID
      });
    } catch {
      res.status(401).json({ verified: false, error: "Invalid or expired Firebase ID token." });
    }
  });
  app.post("/api/admin/authorize-bootstrap", async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`bootstrap:${clientIp}`, 10, 15 * 60 * 1e3);
    if (!rateDecision.allowed) {
      res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        authorized: false,
        error: `Too many setup attempts. Wait ${rateDecision.retryAfterSeconds} seconds.`
      });
      return;
    }
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ authorized: false, error: "Sign in with Firebase Auth first." });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified || !decoded.email) {
        res.status(403).json({
          authorized: false,
          error: "Verify your email address before activating Super Admin privileges."
        });
        return;
      }
      const configuredKey = (process.env.ADMIN_BOOTSTRAP_KEY || "").trim();
      const body = req.body && typeof req.body === "object" ? req.body : {};
      if (configuredKey.length > 0) {
        const providedKey = typeof body.setupKey === "string" ? body.setupKey.trim() : "";
        if (!providedKey || !timingSafeSecretEqual(providedKey, configuredKey)) {
          res.status(403).json({
            authorized: false,
            error: "Invalid or missing Initial Super Admin Setup Passcode."
          });
          return;
        }
      } else if (decoded.email.toLowerCase() !== DEFAULT_BOOTSTRAP_EMAIL) {
        res.status(403).json({
          authorized: false,
          error: "Only the designated institutional Super Admin email can run initial web setup."
        });
        return;
      }
      res.json({
        authorized: true,
        uid: decoded.uid,
        email: decoded.email.toLowerCase()
      });
    } catch {
      res.status(401).json({ authorized: false, error: "Invalid Firebase authentication token." });
    }
  });
  app.post("/api/hours/validate-action", async (req, res) => {
    const clientIp = resolveClientIp(req);
    const policy = RATE_LIMIT_POLICIES.hours_action;
    const rateDecision = limiter.checkAndRecord(`hours_action:${clientIp}`, policy.maxRequests, policy.windowMs);
    if (!rateDecision.allowed) {
      res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        valid: false,
        error: `Too many service hours requests. Wait ${rateDecision.retryAfterSeconds} seconds.`
      });
      return;
    }
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ valid: false, error: "Authentication required to validate service hours." });
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      if (!decoded.email_verified) {
        res.status(403).json({ valid: false, error: "Verified institutional account required." });
        return;
      }
    } catch {
      res.status(401).json({ valid: false, error: "Invalid or expired Firebase authentication token." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const status = body.status;
    if (status !== "Present" && status !== "Absent" && status !== "Excused") {
      res.status(400).json({ valid: false, error: "Attendance status must be Present, Absent, or Excused." });
      return;
    }
    const requiresReason = body.actionType === "reject_hours" || body.actionType === "correct_hours";
    const [rules, eventBounds] = await Promise.all([
      fetchPublicServiceHoursRules(),
      typeof body.eventId === "string" && body.eventId.trim() ? fetchPublicEventBounds(body.eventId.trim()) : Promise.resolve(null)
    ]);
    const validation = validateServiceHourEntry({
      status,
      hoursCredited: Number(body.hoursCredited ?? 0),
      rules,
      event: eventBounds,
      requiresReason,
      reason: body.reason
    });
    if (!validation.valid) {
      res.status(400).json({
        valid: false,
        error: validation.error || "Service hours entry failed institutional validation.",
        effectiveMaxHours: validation.effectiveMaxHours
      });
      return;
    }
    res.json({
      valid: true,
      normalizedHours: validation.normalizedHours,
      effectiveMaxHours: validation.effectiveMaxHours,
      requireApproval: rules.requireApproval
    });
  });
  app.get("/api/merchandise/gateway-status", (_req, res) => {
    const { keyId, source } = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: source !== "none",
      keyId: keyId || null
    });
  });
  app.post("/api/merchandise/validate-order", async (req, res) => {
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`merch_validate:${clientIp}`, 30, 5 * 60 * 1e3);
    if (!rateDecision.allowed) {
      res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        valid: false,
        error: `Too many requests. Wait ${rateDecision.retryAfterSeconds} seconds.`
      });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ valid: false, error: "Order must contain between 1 and 30 line items." });
      return;
    }
    try {
      const productIds = rawItems.map((it) => String(it.productId || ""));
      const [storeSettings, productMap] = await Promise.all([
        fetchPublicStoreSettings(),
        fetchPublicActiveProducts(productIds)
      ]);
      const lines = rawItems.map((it) => {
        const productId = String(it.productId || "").trim();
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`Requested merchandise item (${productId || "unknown"}) is unavailable or inactive.`);
        }
        return {
          product,
          size: String(it.size || ""),
          color: String(it.color || ""),
          quantity: Number(it.quantity || 0)
        };
      });
      const calculated = calculateMerchandiseTotals(lines, storeSettings);
      res.json({
        valid: true,
        ...calculated,
        testMode: storeSettings.testMode
      });
    } catch (err) {
      res.status(400).json({
        valid: false,
        error: err instanceof Error ? err.message : "Unable to validate merchandise order."
      });
    }
  });
  app.post("/api/merchandise/razorpay/create-order", async (req, res) => {
    const { keyId, keySecret } = resolveRazorpayCredentials();
    if (!keyId || !keySecret) {
      res.status(503).json({
        error: "Live Razorpay gateway credentials are not configured on the server."
      });
      return;
    }
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`razorpay_create:${clientIp}`, 12, 10 * 60 * 1e3);
    if (!rateDecision.allowed) {
      res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        error: `Too many payment requests. Wait ${rateDecision.retryAfterSeconds} seconds.`
      });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ error: "Order must contain between 1 and 30 line items." });
      return;
    }
    try {
      const productIds = rawItems.map((it) => String(it.productId || ""));
      const [storeSettings, productMap] = await Promise.all([
        fetchPublicStoreSettings(),
        fetchPublicActiveProducts(productIds)
      ]);
      const lines = rawItems.map((it) => {
        const productId = String(it.productId || "").trim();
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`Requested merchandise item (${productId || "unknown"}) is unavailable or inactive.`);
        }
        return {
          product,
          size: String(it.size || ""),
          color: String(it.color || ""),
          quantity: Number(it.quantity || 0)
        };
      });
      const calculated = calculateMerchandiseTotals(lines, storeSettings);
      const amountPaise = Math.max(100, Math.round(calculated.totalINR * 100));
      const safeReceipt = String(body.receipt || `nss_ord_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpResp = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: safeReceipt
        })
      });
      if (!rzpResp.ok) {
        res.status(502).json({ error: "Unable to initiate Razorpay payment order." });
        return;
      }
      const rzpOrder = await rzpResp.json();
      res.json({
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || "INR",
        keyId,
        calculated
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Unable to create Razorpay payment order."
      });
    }
  });
  app.post("/api/merchandise/razorpay/verify", (req, res) => {
    const { keySecret } = resolveRazorpayCredentials();
    if (!keySecret) {
      res.status(503).json({ verified: false, error: "Razorpay secret is not configured." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const orderId = String(body.razorpay_order_id || "").trim();
    const paymentId = String(body.razorpay_payment_id || "").trim();
    const signature = String(body.razorpay_signature || "").trim();
    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ verified: false, error: "Missing Razorpay verification fields." });
      return;
    }
    const expectedHex = crypto3.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedHex, "utf8");
    const verified = sigBuf.length === expBuf.length && crypto3.timingSafeEqual(sigBuf, expBuf);
    if (!verified) {
      res.status(400).json({ verified: false, error: "Payment signature mismatch." });
      return;
    }
    res.json({ verified: true, orderId, paymentId, signature });
  });
  app.get("/api/auth/session", (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const session = extractPortalSession(req);
      if (!session) {
        res.json({ authenticated: false });
        return;
      }
      res.json({
        authenticated: true,
        role: session.role,
        subject: session.subject,
        displayName: session.displayName || session.subject,
        permissions: resolveSessionEffectivePermissions(session),
        expiresAt: session.expiresAt
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      console.error("Auth session verification error:", err);
      res.status(500).json({ error: "Unable to verify session.", details });
    }
  });
  app.post("/api/auth/logout", (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      clearPortalSessionCookie(req, res);
      res.json({ ok: true });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: "Logout failed.", details });
    }
  });
  app.get("/api/admin/auth/status", (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      res.json({
        firebaseAuthBacked: true
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: "Unable to inspect admin auth status.", details });
    }
  });
  const handleAdminLogin = async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`admin_portal_login:${clientIp}`, 15, 15 * 60 * 1e3);
      if (!rateDecision.allowed) {
        res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many login attempts. Wait ${rateDecision.retryAfterSeconds} seconds before trying again.`
        });
        return;
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ error: "Invalid login payload." });
        return;
      }
      const body = req.body;
      const firebaseIdToken = typeof body.firebaseIdToken === "string" ? body.firebaseIdToken.trim() : "";
      const requestedAdminId = typeof body.adminId === "string" ? body.adminId.trim() : "";
      if (!firebaseIdToken || firebaseIdToken.length < 20) {
        res.status(400).json({
          error: "Firebase authentication token is required. Sign in with your Admin ID or Google account."
        });
        return;
      }
      const decoded = await verifyFirebaseIdToken(firebaseIdToken);
      const profile = await fetchFirestoreAdminAccessProfile({
        uid: decoded.uid,
        email: decoded.email,
        idToken: firebaseIdToken,
        requestedAdminId
      });
      if (!profile.authorized) {
        res.status(profile.disabled ? 403 : 401).json({
          error: profile.error || "Invalid Admin ID, account disabled, or wrong passcode."
        });
        return;
      }
      const issued = issuePortalToken({
        role: "admin",
        subject: decoded.uid,
        signingSecret: getPortalTokenSigningSecret(),
        adminId: profile.adminId,
        displayName: profile.displayName,
        permissions: profile.effectivePermissions
      });
      setPortalSessionCookie(req, res, issued.token);
      res.json({
        authenticated: true,
        role: "admin",
        subject: profile.adminId,
        displayName: profile.displayName,
        permissions: profile.effectivePermissions,
        token: issued.token,
        expiresAt: issued.expiresAt
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[auth] Admin login error:", msg);
      res.status(401).json({
        error: msg.includes("Firebase ID token") || msg.includes("expired") ? "Invalid or expired Firebase sign-in session. Please try signing in again." : msg || "Internal server error during Admin sign-in."
      });
    }
  };
  app.post("/api/admin/login", handleAdminLogin);
  app.post("/api/admin/auth/login", handleAdminLogin);
  app.get("/api/superadmin/auth/status", (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const policy = getActiveSuperadminPolicy();
      res.json({
        configured: policy.configured,
        source: policy.source
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      res.status(500).json({ error: "Unable to inspect superadmin auth status.", details });
    }
  });
  const handleSuperadminSetup = async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`superadmin_setup:${clientIp}`, 10, 15 * 60 * 1e3);
      if (!rateDecision.allowed) {
        res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many setup attempts. Wait ${rateDecision.retryAfterSeconds} seconds.`
        });
        return;
      }
      const policy = getActiveSuperadminPolicy();
      if (policy.configured) {
        res.status(409).json({
          error: "Superadmin credentials are already configured and locked. Please sign in."
        });
        return;
      }
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const email = normalizeEmail(String(body.email || ""));
      const password = typeof body.password === "string" ? body.password : "";
      if (!isValidEmail(email)) {
        res.status(400).json({ error: "Enter a valid Superadmin email address." });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: "Superadmin password must be between 8 and 128 characters." });
        return;
      }
      const { salt, hash } = hashSecretScrypt(password);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      storeMgr.rbacConfig.superadminSetup = {
        email,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await storeMgr.persistRbac();
      const issued = issuePortalToken({
        role: "superadmin",
        subject: email,
        signingSecret: getPortalTokenSigningSecret()
      });
      setPortalSessionCookie(req, res, issued.token);
      res.json({
        authenticated: true,
        role: "superadmin",
        subject: email,
        displayName: "Superadmin",
        token: issued.token,
        expiresAt: issued.expiresAt,
        source: "setup"
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err || "Superadmin setup failed.");
      console.error("Superadmin setup error:", err);
      res.status(500).json({ error: message });
    }
  };
  app.post("/api/superadmin/setup", handleSuperadminSetup);
  app.post("/api/superadmin/auth/setup", handleSuperadminSetup);
  const handleSuperadminLogin = (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const clientIp = resolveClientIp(req);
      const rateDecision = limiter.checkAndRecord(`superadmin_login:${clientIp}`, 10, 15 * 60 * 1e3);
      if (!rateDecision.allowed) {
        res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
        res.status(429).json({
          error: `Too many login attempts. Wait ${rateDecision.retryAfterSeconds} seconds before trying again.`
        });
        return;
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ error: "Invalid login payload." });
        return;
      }
      const body = req.body;
      const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!email || !isValidEmail(email) || !password || password.length > 256) {
        res.status(400).json({ error: "Enter a valid Superadmin email address and password." });
        return;
      }
      const policy = getActiveSuperadminPolicy();
      if (!policy.configured || !policy.email) {
        console.warn("[auth] Superadmin login attempted while Superadmin credentials are not configured.");
        res.status(409).json({
          error: "Superadmin account is not set up yet. Complete initial setup first."
        });
        return;
      }
      const { envEmail, envPassword } = getSuperadminEnvCredentials();
      const ok = verifySuperadminCredentials({
        email,
        password,
        envEmail,
        envPassword,
        setupRecord: storeMgr.rbacConfig.superadminSetup
      });
      if (!ok) {
        console.warn("[auth] Superadmin login rejected: invalid credentials", {
          source: policy.source,
          emailMatched: timingSafeSecretEqual(email, policy.email)
        });
        res.status(401).json({ error: "Invalid Superadmin email or password." });
        return;
      }
      const issued = issuePortalToken({
        role: "superadmin",
        subject: policy.email,
        signingSecret: getPortalTokenSigningSecret()
      });
      setPortalSessionCookie(req, res, issued.token);
      res.json({
        authenticated: true,
        role: "superadmin",
        subject: policy.email,
        displayName: "Superadmin",
        token: issued.token,
        expiresAt: issued.expiresAt,
        source: policy.source
      });
    } catch (err) {
      console.error(
        "[auth] Superadmin login internal error:",
        err instanceof Error ? { name: err.name, message: err.message } : String(err)
      );
      res.status(500).json({ error: "Internal server error during Superadmin sign-in." });
    }
  };
  app.post("/api/superadmin/login", handleSuperadminLogin);
  app.post("/api/superadmin/auth/login", handleSuperadminLogin);
  app.get("/api/superadmin/admins", (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    res.json({
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary)
    });
  });
  app.post("/api/superadmin/admins", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const adminId = normalizeAdminId(String(body.adminId || ""));
    const displayName = String(body.displayName || "").trim().slice(0, 80);
    const passcode = typeof body.passcode === "string" ? body.passcode : "";
    if (!isValidAdminId(adminId)) {
      res.status(400).json({
        error: "Admin ID must be 3\u201340 characters using letters, numbers, hyphens, or underscores."
      });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: "Display name must be at least 2 characters." });
      return;
    }
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: "Admin Passcode must be between 6 and 128 characters." });
      return;
    }
    if (storeMgr.rbacConfig.adminAccounts.some(
      (a) => normalizeAdminId(a.adminId) === adminId
    )) {
      res.status(409).json({ error: `Admin ID "${adminId}" already exists.` });
      return;
    }
    const { salt, hash } = hashSecretScrypt(passcode);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const record = {
      id: `adm_${Date.now().toString(36)}_${crypto3.randomBytes(4).toString("hex")}`,
      adminId,
      displayName,
      passcodeSalt: salt,
      passcodeHash: hash,
      disabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: null
    };
    storeMgr.rbacConfig.adminAccounts.unshift(record);
    await storeMgr.persistRbac();
    res.status(201).json({
      account: toPublicAdminSummary(record)
    });
  });
  app.put("/api/superadmin/admins/:id", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const id = String(req.params.id || "").trim();
    const idx = storeMgr.rbacConfig.adminAccounts.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Admin account not found." });
      return;
    }
    const existing = storeMgr.rbacConfig.adminAccounts[idx];
    const body = req.body && typeof req.body === "object" ? req.body : {};
    let nextAdminId = existing.adminId;
    if (body.adminId !== void 0) {
      const candidateId = normalizeAdminId(String(body.adminId || ""));
      if (!isValidAdminId(candidateId)) {
        res.status(400).json({ error: "Invalid Admin ID format." });
        return;
      }
      if (storeMgr.rbacConfig.adminAccounts.some(
        (a) => a.id !== id && normalizeAdminId(a.adminId) === candidateId
      )) {
        res.status(409).json({ error: `Admin ID "${candidateId}" already exists.` });
        return;
      }
      nextAdminId = candidateId;
    }
    let nextDisplayName = existing.displayName;
    if (body.displayName !== void 0) {
      const candidateName = String(body.displayName || "").trim().slice(0, 80);
      if (candidateName.length < 2) {
        res.status(400).json({ error: "Display name must be at least 2 characters." });
        return;
      }
      nextDisplayName = candidateName;
    }
    let nextSalt = existing.passcodeSalt;
    let nextHash = existing.passcodeHash;
    if (typeof body.passcode === "string" && body.passcode.length > 0) {
      if (body.passcode.length < 6 || body.passcode.length > 128) {
        res.status(400).json({ error: "Admin Passcode must be between 6 and 128 characters." });
        return;
      }
      const hashed = hashSecretScrypt(body.passcode);
      nextSalt = hashed.salt;
      nextHash = hashed.hash;
    }
    const nextDisabled = typeof body.disabled === "boolean" ? body.disabled : existing.disabled;
    const nextOverrides = body.permissionOverrides !== void 0 ? normalizeAdminPermissionOverrides(body.permissionOverrides) : existing.permissionOverrides;
    const updated = {
      ...existing,
      adminId: nextAdminId,
      displayName: nextDisplayName,
      passcodeSalt: nextSalt,
      passcodeHash: nextHash,
      disabled: nextDisabled,
      permissionOverrides: nextOverrides,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    storeMgr.rbacConfig.adminAccounts[idx] = updated;
    await storeMgr.persistRbac();
    res.json({
      account: toPublicAdminSummary(updated)
    });
  });
  app.delete("/api/superadmin/admins/:id", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const id = String(req.params.id || "").trim();
    const before = storeMgr.rbacConfig.adminAccounts.length;
    storeMgr.rbacConfig.adminAccounts = storeMgr.rbacConfig.adminAccounts.filter(
      (a) => a.id !== id
    );
    if (storeMgr.rbacConfig.adminAccounts.length === before) {
      res.status(404).json({ error: "Admin account not found." });
      return;
    }
    await storeMgr.persistRbac();
    res.json({ deletedId: id });
  });
  app.get("/api/superadmin/permissions", (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    res.json({
      globalPermissions: normalizeAdminPermissionMap(
        storeMgr.rbacConfig.adminPermissions,
        DEFAULT_ADMIN_PERMISSIONS
      ),
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary)
    });
  });
  app.put("/api/superadmin/permissions", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (body.globalPermissions && typeof body.globalPermissions === "object") {
      storeMgr.rbacConfig.adminPermissions = normalizeAdminPermissionMap(
        body.globalPermissions,
        storeMgr.rbacConfig.adminPermissions
      );
    }
    if (body.accountOverrides && typeof body.accountOverrides === "object") {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      storeMgr.rbacConfig.adminAccounts = storeMgr.rbacConfig.adminAccounts.map((acc) => {
        if (!(acc.id in body.accountOverrides)) return acc;
        return {
          ...acc,
          permissionOverrides: normalizeAdminPermissionOverrides(body.accountOverrides[acc.id]),
          updatedAt: nowIso
        };
      });
    }
    await storeMgr.persistRbac();
    res.json({
      globalPermissions: storeMgr.rbacConfig.adminPermissions,
      accounts: storeMgr.rbacConfig.adminAccounts.map(toPublicAdminSummary)
    });
  });
  app.get("/api/superadmin/cms/overview", (req, res) => {
    const session = requireSuperadmin(req, res);
    if (!session) return;
    const policy = getActiveSuperadminPolicy();
    const gw = resolveRazorpayCredentials();
    res.json({
      siteContent: storeMgr.cmsStore.siteContent,
      collections: storeMgr.cmsStore.collections,
      deletedIds: storeMgr.cmsStore.deletedIds,
      superadmin: {
        email: policy.email,
        source: policy.source
      },
      gateway: {
        razorpayConfigured: gw.source !== "none",
        keyId: gw.keyId || "",
        source: gw.source
      },
      analytics: buildVisitorAnalyticsSummary(visitorAnalyticsState),
      updatedAt: storeMgr.cmsStore.updatedAt
    });
  });
  app.put("/api/superadmin/cms/site-content/:docKey", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const docKey = String(req.params.docKey || "").trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(400).json({ error: "Invalid site content key." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      res.status(400).json({ error: 'Expected object payload under "data".' });
      return;
    }
    storeMgr.cmsStore.siteContent[docKey] = body.data;
    await storeMgr.persistCms();
    res.json({ docKey, data: body.data, updatedAt: storeMgr.cmsStore.updatedAt });
  });
  app.post("/api/superadmin/cms/:collection", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || "").trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      res.status(400).json({ error: "Unsupported CMS collection." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const explicitId = typeof body.id === "string" && body.id.trim() ? body.id.trim() : null;
    const item = storeMgr.upsertCollectionItem(collectionName, explicitId, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.put("/api/superadmin/cms/:collection/:id", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || "").trim();
    const id = String(req.params.id || "").trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: "Invalid collection or record ID." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const item = storeMgr.upsertCollectionItem(collectionName, id, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.delete("/api/superadmin/cms/:collection/:id", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const collectionName = String(req.params.collection || "").trim();
    const id = String(req.params.id || "").trim();
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: "Invalid collection or record ID." });
      return;
    }
    storeMgr.deleteCollectionItem(collectionName, id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.get("/api/superadmin/razorpay", (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const gw = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: gw.source !== "none",
      keyId: gw.keyId || "",
      source: gw.source
    });
  });
  app.put("/api/superadmin/razorpay", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (body.clearOverride) {
      storeMgr.cmsStore.razorpayOverride = null;
      await storeMgr.persistCms();
      const gw2 = resolveRazorpayCredentials();
      res.json({ razorpayConfigured: gw2.source !== "none", keyId: gw2.keyId || "", source: gw2.source });
      return;
    }
    const keyId = String(body.keyId || "").trim();
    const keySecret = String(body.keySecret || "").trim();
    if (!keyId || !keySecret) {
      res.status(400).json({ error: "Both Razorpay Key ID and Key Secret are required." });
      return;
    }
    storeMgr.cmsStore.razorpayOverride = {
      keyId,
      keySecret,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await storeMgr.persistCms();
    const gw = resolveRazorpayCredentials();
    res.json({
      razorpayConfigured: gw.source !== "none",
      keyId: gw.keyId || "",
      source: gw.source
    });
  });
  app.post("/api/superadmin/upload", async (req, res) => {
    if (!requireSuperadmin(req, res)) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const filename = resolveSafeUploadFilename(String(body.mimeType || ""));
    if (!filename) {
      res.status(400).json({ error: "Unsupported media file type." });
      return;
    }
    const buf = Buffer.from(String(body.dataBase64 || ""), "base64");
    const maxBytes = body.mimeType === "application/pdf" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (!buf.length || buf.length > maxBytes) {
      res.status(400).json({ error: "Uploaded file is empty or exceeds allowed size limit." });
      return;
    }
    const url = await storeMgr.saveUploadedFile(filename, buf);
    res.json({ url });
  });
  app.get("/api/admin/permissions", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const rawFirebaseToken = req.headers["x-firebase-id-token"];
    const firebaseIdToken = typeof rawFirebaseToken === "string" ? rawFirebaseToken.trim() : "";
    if (session.role === "admin" && firebaseIdToken.length > 20) {
      try {
        const decoded = await verifyFirebaseIdToken(firebaseIdToken);
        if (!session.adminRecordId || decoded.uid === session.adminRecordId) {
          const profile = await fetchFirestoreAdminAccessProfile({
            uid: decoded.uid,
            email: decoded.email,
            idToken: firebaseIdToken,
            requestedAdminId: session.subject
          });
          if (!profile.authorized) {
            clearPortalSessionCookie(req, res);
            res.status(403).json({
              error: profile.error || "Admin account disabled or revoked."
            });
            return;
          }
          const issued = issuePortalToken({
            role: "admin",
            subject: decoded.uid,
            signingSecret: getPortalTokenSigningSecret(),
            adminId: profile.adminId,
            displayName: profile.displayName,
            permissions: profile.effectivePermissions
          });
          setPortalSessionCookie(req, res, issued.token);
          res.json({
            role: "admin",
            permissions: profile.effectivePermissions,
            refreshedToken: issued.token
          });
          return;
        }
      } catch {
      }
    }
    res.json({
      role: session.role,
      permissions: resolveSessionEffectivePermissions(session)
    });
  });
  app.get("/api/admin/cms/overview", (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    res.json({
      siteContent: storeMgr.cmsStore.siteContent,
      collections: storeMgr.cmsStore.collections,
      deletedIds: storeMgr.cmsStore.deletedIds,
      permissions: resolveSessionEffectivePermissions(session),
      analytics: buildVisitorAnalyticsSummary(visitorAnalyticsState),
      updatedAt: storeMgr.cmsStore.updatedAt
    });
  });
  app.put("/api/admin/cms/site-content/:docKey", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const docKey = String(req.params.docKey || "").trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(400).json({ error: "Invalid site content key." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      res.status(400).json({ error: 'Expected object payload under "data".' });
      return;
    }
    let nextDataToStore = body.data;
    if (session.role === "admin") {
      const perms = resolveSessionEffectivePermissions(session);
      const targetPerm = resolvePermissionKeyForSiteContentDoc(docKey);
      if (!targetPerm) {
        res.status(403).json({ error: "Access denied for this website setting." });
        return;
      }
      if (targetPerm === "composite_settings") {
        const existingSettings = storeMgr.cmsStore.siteContent.settings || {};
        const blocked = findBlockedPermissionForSettingsUpdate(
          existingSettings,
          body.data,
          perms
        );
        if (blocked) {
          res.status(403).json({
            error: `Access denied: "${getPermissionLabel(blocked)}" editing is disabled for your Admin account.`,
            lockedPermission: blocked
          });
          return;
        }
        nextDataToStore = { ...existingSettings, ...body.data };
      } else if (targetPerm === "composite_contactInfo") {
        const existingContact = storeMgr.cmsStore.siteContent.contactInfo || {};
        const blocked = findBlockedPermissionForContactInfoUpdate(
          existingContact,
          body.data,
          perms
        );
        if (blocked) {
          res.status(403).json({
            error: `Access denied: "${getPermissionLabel(blocked)}" editing is disabled for your Admin account.`,
            lockedPermission: blocked
          });
          return;
        }
        nextDataToStore = { ...existingContact, ...body.data };
      } else {
        if (!requireAdminSectionPermission(session, res, targetPerm)) return;
      }
    }
    storeMgr.cmsStore.siteContent[docKey] = nextDataToStore;
    await storeMgr.persistCms();
    res.json({ docKey, data: nextDataToStore, updatedAt: storeMgr.cmsStore.updatedAt });
  });
  app.post("/api/admin/cms/:collection", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || "").trim();
    if (collectionName === "admins") {
      res.status(403).json({
        error: "Access denied: Admin and Superadmin account records can only be managed in /superadmin."
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName)) {
      res.status(400).json({ error: "Unsupported CMS collection." });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === "admin") {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const explicitId = typeof body.id === "string" && body.id.trim() ? body.id.trim() : null;
    const item = storeMgr.upsertCollectionItem(collectionName, explicitId, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.put("/api/admin/cms/:collection/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || "").trim();
    const id = String(req.params.id || "").trim();
    if (collectionName === "admins") {
      res.status(403).json({
        error: "Access denied: Admin and Superadmin account records can only be managed in /superadmin."
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: "Invalid collection or record ID." });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === "admin") {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const item = storeMgr.upsertCollectionItem(collectionName, id, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.delete("/api/admin/cms/:collection/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const collectionName = String(req.params.collection || "").trim();
    const id = String(req.params.id || "").trim();
    if (collectionName === "admins") {
      res.status(403).json({
        error: "Access denied: Admin and Superadmin account records can only be managed in /superadmin."
      });
      return;
    }
    if (!ALL_CMS_COLLECTIONS.has(collectionName) || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: "Invalid collection or record ID." });
      return;
    }
    const permKey = resolvePermissionKeyForCollection(collectionName);
    if (session.role === "admin") {
      if (!permKey || !requireAdminSectionPermission(session, res, permKey)) return;
    }
    storeMgr.deleteCollectionItem(collectionName, id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections[collectionName] });
  });
  app.post("/api/admin/upload", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (session.role === "admin") {
      const requestedPerm = resolvePermissionKeyForUploadSection(body.section || "");
      if (requestedPerm) {
        if (!requireAdminSectionPermission(session, res, requestedPerm)) return;
      } else {
        const perms = resolveSessionEffectivePermissions(session);
        const anyMediaAllowed = perms.gallery || perms.activities_events || perms.notices || perms.hero_banner || perms.objectives || perms.merchandise || perms.certificates || perms.support_contact;
        if (!anyMediaAllowed) {
          res.status(403).json({ error: "Access denied: media uploads are disabled for your Admin account." });
          return;
        }
      }
    }
    const mimeType = String(body.mimeType || "");
    const filename = resolveSafeUploadFilename(mimeType);
    if (!filename) {
      res.status(400).json({ error: "Unsupported file type. Upload JPG, PNG, WebP, or PDF." });
      return;
    }
    const buf = Buffer.from(String(body.dataBase64 || ""), "base64");
    const maxBytes = mimeType === "application/pdf" ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (!buf.length || buf.length > maxBytes) {
      res.status(400).json({ error: "Uploaded file is empty or exceeds allowed size limit." });
      return;
    }
    const url = await storeMgr.saveUploadedFile(filename, buf);
    res.json({ url });
  });
  app.get("/api/admin/gallery", (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      albums: storeMgr.cmsStore.collections.galleryAlbums || [],
      items: storeMgr.cmsStore.collections.galleryItems || [],
      deletedAlbumIds: storeMgr.cmsStore.deletedIds.galleryAlbums || [],
      deletedItemIds: storeMgr.cmsStore.deletedIds.galleryItems || []
    });
  });
  app.post("/api/admin/gallery/albums", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "gallery")) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const album = storeMgr.upsertCollectionItem("galleryAlbums", null, body);
    await storeMgr.persistCms();
    res.json({ album, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });
  app.put("/api/admin/gallery/albums/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "gallery")) return;
    const id = String(req.params.id || "").trim();
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const album = storeMgr.upsertCollectionItem("galleryAlbums", id, body);
    await storeMgr.persistCms();
    res.json({ album, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });
  app.delete("/api/admin/gallery/albums/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "gallery")) return;
    const id = String(req.params.id || "").trim();
    storeMgr.deleteCollectionItem("galleryAlbums", id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, albums: storeMgr.cmsStore.collections.galleryAlbums });
  });
  app.post("/api/admin/gallery/items", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "gallery")) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const item = storeMgr.upsertCollectionItem("galleryItems", null, body);
    await storeMgr.persistCms();
    res.json({ item, items: storeMgr.cmsStore.collections.galleryItems });
  });
  app.delete("/api/admin/gallery/items/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "gallery")) return;
    const id = String(req.params.id || "").trim();
    storeMgr.deleteCollectionItem("galleryItems", id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, items: storeMgr.cmsStore.collections.galleryItems });
  });
  app.get("/api/admin/activities", (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      activities: storeMgr.cmsStore.collections.activities || [],
      events: storeMgr.cmsStore.collections.events || [],
      deletedActivityIds: storeMgr.cmsStore.deletedIds.activities || [],
      deletedEventIds: storeMgr.cmsStore.deletedIds.events || []
    });
  });
  app.post("/api/admin/activities", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const activity = storeMgr.upsertCollectionItem("activities", null, body);
    await storeMgr.persistCms();
    res.json({ activity, activities: storeMgr.cmsStore.collections.activities });
  });
  app.put("/api/admin/activities/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const id = String(req.params.id || "").trim();
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const activity = storeMgr.upsertCollectionItem("activities", id, body);
    await storeMgr.persistCms();
    res.json({ activity, activities: storeMgr.cmsStore.collections.activities });
  });
  app.delete("/api/admin/activities/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const id = String(req.params.id || "").trim();
    storeMgr.deleteCollectionItem("activities", id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, activities: storeMgr.cmsStore.collections.activities });
  });
  app.post("/api/admin/events", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const event = storeMgr.upsertCollectionItem("events", null, body);
    await storeMgr.persistCms();
    res.json({ event, events: storeMgr.cmsStore.collections.events });
  });
  app.put("/api/admin/events/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const id = String(req.params.id || "").trim();
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const event = storeMgr.upsertCollectionItem("events", id, body);
    await storeMgr.persistCms();
    res.json({ event, events: storeMgr.cmsStore.collections.events });
  });
  app.delete("/api/admin/events/:id", async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "activities_events")) return;
    const id = String(req.params.id || "").trim();
    storeMgr.deleteCollectionItem("events", id);
    await storeMgr.persistCms();
    res.json({ deletedId: id, events: storeMgr.cmsStore.collections.events });
  });
  const handleGetHours = (req, res) => {
    if (!requireAdminOrSuperadmin(req, res)) return;
    res.json({
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: coordinatorHoursStore.updatedAt || null
    });
  };
  app.get("/api/admin/hours", handleGetHours);
  app.get("/api/coordinator/hours", handleGetHours);
  const handleImportHours = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawRows = Array.isArray(body.rows) ? body.rows : [];
    if (rawRows.length === 0) {
      res.status(400).json({ error: "No CSV rows provided for import." });
      return;
    }
    if (rawRows.length > MAX_COORDINATOR_CSV_ROWS) {
      res.status(400).json({
        error: `Import exceeds maximum of ${MAX_COORDINATOR_CSV_ROWS} rows per batch.`
      });
      return;
    }
    const validatedRows = [];
    for (let i = 0; i < rawRows.length; i += 1) {
      const check = validateCoordinatorRowInput(rawRows[i] || {});
      if (!check.ok) {
        res.status(400).json({ error: `Row ${i + 1}: ${check.error}` });
        return;
      }
      validatedRows.push(check.value);
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const mode = body.mode === "replace" ? "replace" : "merge";
    let createdCount = 0;
    let updatedCount = 0;
    if (mode === "replace") {
      const nextEntries = validatedRows.map((row) => ({
        id: makeCoordinatorEntryId(),
        ...row,
        updatedAt: nowIso
      }));
      createdCount = nextEntries.length;
      coordinatorHoursStore.entries = nextEntries;
    } else {
      const indexByKey = /* @__PURE__ */ new Map();
      const working = [...coordinatorHoursStore.entries];
      working.forEach((entry, idx) => {
        indexByKey.set(buildCoordinatorEntryDedupeKey(entry), idx);
      });
      for (const row of validatedRows) {
        const key = buildCoordinatorEntryDedupeKey(row);
        const existingIdx = indexByKey.get(key);
        if (existingIdx !== void 0) {
          working[existingIdx] = {
            ...working[existingIdx],
            ...row,
            updatedAt: nowIso
          };
          updatedCount += 1;
        } else {
          working.push({
            id: makeCoordinatorEntryId(),
            ...row,
            updatedAt: nowIso
          });
          indexByKey.set(key, working.length - 1);
          createdCount += 1;
        }
      }
      coordinatorHoursStore.entries = working;
    }
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      importedCount: validatedRows.length,
      createdCount,
      updatedCount,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.post("/api/admin/hours/import", handleImportHours);
  app.post("/api/coordinator/hours/import", handleImportHours);
  const handleAddHoursEntry = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const check = validateCoordinatorRowInput(
      req.body && typeof req.body === "object" ? req.body : {}
    );
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const newEntry = {
      id: makeCoordinatorEntryId(),
      ...check.value,
      updatedAt: nowIso
    };
    coordinatorHoursStore.entries = [newEntry, ...coordinatorHoursStore.entries];
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      entry: newEntry,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.post("/api/admin/hours/entry", handleAddHoursEntry);
  app.post("/api/coordinator/hours/entry", handleAddHoursEntry);
  const handleUpdateHoursEntry = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const entryId = String(req.params.id || "").trim();
    const idx = coordinatorHoursStore.entries.findIndex((e) => e.id === entryId);
    if (idx === -1) {
      res.status(404).json({ error: "Volunteer hour entry not found." });
      return;
    }
    const check = validateCoordinatorRowInput(
      req.body && typeof req.body === "object" ? req.body : {}
    );
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const updated = {
      ...coordinatorHoursStore.entries[idx],
      ...check.value,
      updatedAt: nowIso
    };
    coordinatorHoursStore.entries[idx] = updated;
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      entry: updated,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.put("/api/admin/hours/entry/:id", handleUpdateHoursEntry);
  app.put("/api/coordinator/hours/entry/:id", handleUpdateHoursEntry);
  const handleDeleteHoursEntry = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const entryId = String(req.params.id || "").trim();
    const beforeLen = coordinatorHoursStore.entries.length;
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.filter((e) => e.id !== entryId);
    if (coordinatorHoursStore.entries.length === beforeLen) {
      res.status(404).json({ error: "Volunteer hour entry not found." });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      deletedId: entryId,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.delete("/api/admin/hours/entry/:id", handleDeleteHoursEntry);
  app.delete("/api/coordinator/hours/entry/:id", handleDeleteHoursEntry);
  const handleUpdateHoursVolunteer = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const targetVid = normalizeVolunteerIdInput(req.params.volunteerId || "");
    if (!targetVid || !isValidVolunteerLookupId(targetVid)) {
      res.status(400).json({ error: "Invalid Volunteer ID." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const nextVid = normalizeVolunteerIdInput(String(body.newVolunteerId ?? targetVid));
    if (!nextVid || !isValidVolunteerLookupId(nextVid)) {
      res.status(400).json({
        error: "Volunteer ID must be 4\u201340 characters using letters, numbers, hyphens, or underscores."
      });
      return;
    }
    const nextName = String(body.name ?? "").trim().slice(0, 120);
    if (nextName.length < 2) {
      res.status(400).json({ error: "Volunteer name must be at least 2 characters." });
      return;
    }
    const nextBranchBatch = String(body.branchBatch ?? "").trim().slice(0, 120) || "GEC Godda";
    let touched = 0;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.map((entry) => {
      if (normalizeVolunteerIdInput(entry.volunteerId) !== targetVid) {
        return entry;
      }
      touched += 1;
      return {
        ...entry,
        volunteerId: nextVid,
        name: nextName,
        branchBatch: nextBranchBatch,
        updatedAt: nowIso
      };
    });
    if (touched === 0) {
      res.status(404).json({ error: "Volunteer ID not found in ledger." });
      return;
    }
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      updatedEntriesCount: touched,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.put("/api/admin/hours/volunteer/:volunteerId", handleUpdateHoursVolunteer);
  app.put("/api/coordinator/hours/volunteer/:volunteerId", handleUpdateHoursVolunteer);
  const handleDeleteHoursVolunteer = async (req, res) => {
    const session = requireAdminOrSuperadmin(req, res);
    if (!session || !requireAdminSectionPermission(session, res, "volunteers_hours")) return;
    const targetVid = normalizeVolunteerIdInput(req.params.volunteerId || "");
    if (!targetVid || !isValidVolunteerLookupId(targetVid)) {
      res.status(400).json({ error: "Invalid Volunteer ID." });
      return;
    }
    const beforeLen = coordinatorHoursStore.entries.length;
    coordinatorHoursStore.entries = coordinatorHoursStore.entries.filter(
      (e) => normalizeVolunteerIdInput(e.volunteerId) !== targetVid
    );
    if (coordinatorHoursStore.entries.length === beforeLen) {
      res.status(404).json({ error: "Volunteer ID not found." });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    coordinatorHoursStore.updatedAt = nowIso;
    await persistCoordinatorHours();
    res.json({
      deletedVolunteerId: targetVid,
      entries: coordinatorHoursStore.entries,
      volunteers: summarizeCoordinatorVolunteers(coordinatorHoursStore.entries),
      updatedAt: nowIso
    });
  };
  app.delete("/api/admin/hours/volunteer/:volunteerId", handleDeleteHoursVolunteer);
  app.delete("/api/coordinator/hours/volunteer/:volunteerId", handleDeleteHoursVolunteer);
  app.get("/api/public/cms/site-content/:docKey", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const docKey = String(req.params.docKey || "").trim();
    if (!ALLOWED_SITE_CONTENT_KEYS.has(docKey)) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ data: storeMgr.cmsStore.siteContent[docKey] || null });
  });
  app.get("/api/public/cms/collection/:collectionName", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const col = String(req.params.collectionName || "").trim();
    if (!PUBLIC_CMS_COLLECTIONS.has(col)) {
      res.status(404).json({ error: "Collection not found or non-public." });
      return;
    }
    const rawItems = storeMgr.cmsStore.collections[col] || [];
    const publicItems = rawItems.filter((item) => {
      if (col === "merchandiseProducts") return item.active === true;
      if ("publishStatus" in item) return item.publishStatus === "Published";
      return true;
    });
    res.json({
      items: publicItems,
      hiddenOrEditedIds: rawItems.map((i) => i.id),
      deletedIds: storeMgr.cmsStore.deletedIds[col] || []
    });
  });
  app.get("/api/public/cms/verify-certificate/:certId", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const cleaned = String(req.params.certId || "").trim().toUpperCase();
    const list = storeMgr.cmsStore.collections.certificateVerifications || [];
    const found = list.find(
      (c) => String(c.certificateId || c.id || "").toUpperCase() === cleaned
    );
    if (!found) {
      res.status(404).json({ found: false });
      return;
    }
    res.json({ found: true, record: found });
  });
  app.get("/api/public/cms/track-order/:orderNumber", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const cleaned = String(req.params.orderNumber || "").trim().toUpperCase();
    const list = storeMgr.cmsStore.collections.merchandiseOrderTrackers || [];
    const found = list.find(
      (t) => String(t.orderNumber || t.id || "").toUpperCase() === cleaned
    );
    if (!found) {
      res.status(404).json({ found: false });
      return;
    }
    res.json({ found: true, tracker: found });
  });
  app.get("/api/public-hours/:volunteerId", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const clientIp = resolveClientIp(req);
    const rateDecision = limiter.checkAndRecord(`public_hours:${clientIp}`, 60, 5 * 60 * 1e3);
    if (!rateDecision.allowed) {
      res.setHeader("Retry-After", String(rateDecision.retryAfterSeconds));
      res.status(429).json({
        error: `Too many lookup requests. Please wait ${rateDecision.retryAfterSeconds} seconds.`
      });
      return;
    }
    const normalizedId = normalizeVolunteerIdInput(req.params.volunteerId || "");
    if (!normalizedId || !isValidVolunteerLookupId(normalizedId)) {
      res.status(400).json({ error: "Invalid NSS Volunteer ID format." });
      return;
    }
    const ledger = buildCoordinatorPublicLedger(normalizedId, coordinatorHoursStore.entries);
    if (!ledger) {
      res.status(404).json({ found: false });
      return;
    }
    res.json({ found: true, ledger });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  app.get("/robots.txt", (req, res) => {
    const proto = isRequestHttps(req) ? "https" : "http";
    const inferredOrigin = resolveEffectiveAppUrl() || `${proto}://${req.get("host")}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("text/plain; charset=utf-8").send(buildRobotsTxt(baseUrl));
  });
  app.get("/sitemap.xml", (req, res) => {
    const proto = isRequestHttps(req) ? "https" : "http";
    const inferredOrigin = resolveEffectiveAppUrl() || `${proto}://${req.get("host")}`;
    const baseUrl = normalizeBaseUrl(inferredOrigin);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("application/xml; charset=utf-8").send(buildSitemapXml(baseUrl));
  });
  if (includeFrontend) {
    if (process.env.NODE_ENV !== "production" && !isVercelRuntime()) {
      const viteModuleName = "vite";
      const { createServer: createViteServer } = await import(viteModuleName);
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path2.resolve(APP_ROOT, "dist");
      app.use(
        express.static(distPath, {
          setHeaders(res, filePath) {
            if (filePath.includes(`${path2.sep}assets${path2.sep}`)) {
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            } else if (filePath.endsWith(".html")) {
              res.setHeader("Cache-Control", "no-cache");
            } else {
              res.setHeader("Cache-Control", "public, max-age=604800");
            }
          }
        })
      );
      app.get("*", (_req, res) => {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(path2.join(distPath, "index.html"));
      });
    }
  }
  app.use((err, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status = typeof err?.status === "number" ? Number(err.status) : typeof err?.statusCode === "number" ? Number(err.statusCode) : 500;
    const message = err instanceof Error ? err.message : String(err || "Unknown server error");
    console.error("Unhandled Express error:", err);
    res.status(status).json({
      error: message
    });
  });
  return app;
}
var cachedVercelAppPromise = null;
function getVercelApp() {
  if (!cachedVercelAppPromise) {
    cachedVercelAppPromise = createServerApp({ includeFrontend: false }).catch((err) => {
      cachedVercelAppPromise = null;
      throw err;
    });
  }
  return cachedVercelAppPromise;
}
function isDirectServerEntrypoint() {
  if (isVercelRuntime() || !process.argv[1]) return false;
  try {
    return fs2.realpathSync(process.argv[1]) === fs2.realpathSync(__filename);
  } catch {
    return path2.resolve(process.argv[1]) === path2.resolve(__filename);
  }
}
async function startStandaloneServer() {
  const app = await createServerApp({ includeFrontend: true });
  app.listen(PORT, HOST, () => {
    console.log(`NSS GEC Godda server listening on http://${HOST}:${PORT}`);
  });
}
if (isDirectServerEntrypoint()) {
  void startStandaloneServer();
}

// serverApiEntry.ts
async function handler(req, res) {
  try {
    const app = await getVercelApp();
    await new Promise((resolve, reject) => {
      if (res.writableEnded) {
        resolve();
        return;
      }
      const cleanup = () => {
        res.removeListener("finish", onFinish);
        res.removeListener("close", onFinish);
      };
      const onFinish = () => {
        cleanup();
        resolve();
      };
      res.once("finish", onFinish);
      res.once("close", onFinish);
      app(req, res, (err) => {
        cleanup();
        if (err) {
          reject(err);
          return;
        }
        if (res.writableEnded) {
          resolve();
          return;
        }
        if (!res.headersSent) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: "API endpoint not found." }));
          resolve();
        }
      });
    });
  } catch (err) {
    console.error("Vercel API handler error:", err);
    const message = err instanceof Error ? err.message : String(err || "Internal server error.");
    if (!res.headersSent && !res.writableEnded) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: message }));
    }
  }
}
export {
  handler as default
};
