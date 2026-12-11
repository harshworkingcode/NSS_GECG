# Security Summary

**Reviewed Files**: 31
**Issues Resolved**: 14

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Direct Firestore Module Permission Bypass | `firestore.rules` | 64 | `firestore.rules` verified whether a user was an active Admin or staff member, without enforcing global or per-admin module permissions (`notices`, `gallery`, `volunteers_hours`, etc.) or locking `siteContent/serviceHoursRules` to Superadmin on direct client reads/writes. | High | Fixed | Added `isGlobalModuleEnabled()`, `isModuleEnabledForCurrentAdmin()`, `isStaffWithModule()`, and `isAdminWithModule()` across all operational collections, added composite field-level rules for `siteContent/settings` and `siteContent/contactInfo`, restricted `/admins/{userId}` reads, and locked `siteContent/serviceHoursRules` to `isSuperAdmin()`. |
| Stale 8-Hour Token Claims & Blind Session Trust | `server.ts` | 1086 | Backend routes (`/api/admin/*`, `/api/coordinator/hours/*`, `/api/analytics/admin-details`, `/api/auth/session`) trusted permissions embedded in an 8-hour HMAC cookie/token instead of verifying live Firestore account status and permissions. | High | Fixed | Removed `tokenPermissions` trust, required verified `X-Firebase-ID-Token` matching the Admin UID via `resolveLiveAdminAccess()`, enforced live Firestore `admins/{uid}` + `adminAccounts/{uid}` + `adminSettings/globalPermissions` checks (zero cache on mutations, 10s read cache), and immediately cleared session cookies with HTTP 401/403 when disabled or revoked. |
| Orphaned Firebase Auth & Legacy Admin Storage | `src/firebase/adminRbacService.ts` | 132 | Failed batch commits during Admin creation or passcode reset could leave orphaned accounts in Firebase Auth, deleted accounts lacked audit tracking, and `/api/superadmin/admins*` still exposed temporary `/tmp/nss-data.json` storage. | Medium | Fixed | Added secondary-app `deleteUser()` rollback on failed batch commits, recorded `retiredAdminAuthRefs/{uid}` on deletions/resets for Firebase Auth console cleanup, enforced `signOut()` on orphaned/disabled sessions in `AuthContext.tsx`, and removed `/api/superadmin/admins*`, `/api/superadmin/permissions`, and runtime `adminAccounts`/`adminPermissions` fallbacks from `server.ts` and `serverCmsStore.ts`. |
| Spoofable Client IP in Rate Limiter | `server.ts` | 233 | `resolveClientIp()` manually read the leftmost value of the raw `X-Forwarded-For` header even with `trust proxy = 1` configured, allowing callers to bypass IP-based rate limits by rotating forged headers. | High | Fixed | Updated `resolveClientIp()` to use Express's `trust proxy`-resolved `req.ip` (with `req.socket.remoteAddress` fallback), preventing client header spoofing. |
| Merchandise Payment Mode & Price Integrity | `firestore.rules` | 1110 | Order creation allowed `'test'` mode orders even when live mode was configured and did not validate live Razorpay token formats or cross-check tracker totals on creation. | High | Fixed | Enforced `storeSettings` `storeEnabled`/`codEnabled`/`testMode` checks, strict Razorpay live `order_`/`pay_`/64-hex signature patterns, and tracker total/status consistency in `firestore.rules` (deployed). |
| Unvalidated Partner Website Links | `src/pages/HomePage.tsx` | 543 | Collaborator anchor tags rendered `partner.websiteUrl` directly into `href` without validating the URL protocol at render time. | Medium | Fixed | Guarded collaborator `href` rendering with `isSafeUrl()` so only `http:`, `https:`, or relative URLs render as clickable links. |
| Hidden Team Email Leakage | `src/components/admin/AdminCmsCommsPanels.tsx` | 649 | When an administrator unchecked "Show Email Publicly", the saved `teamMembers` document still wrote the email address into a publicly readable directory collection. | Medium | Fixed | Cleared `email` whenever `showEmailPublicly` is `false` in `AdminTeamPanel` and enforced `data.showEmailPublicly == true \|\| !('email' in data) \|\| data.email == ''` in `firestore.rules`. |
| Unthrottled Public Submissions & Lookups | `src/firebase/services.ts` | 66 | Public volunteer applications, blood donor pledges, contact messages, tracker lookups, and certificate lookups went directly to Firestore without server-side rate limiting or automated spam filtering. | High | Fixed | Added `POST /api/security/check-submission` in `server.ts` with sliding-window IP rate limits, honeypot inspection, and dwell-time verification across all public endpoints plus hidden honeypot fields on all 3 public forms. |
| Unrestricted Bulk PII Exports | `src/components/admin/AdminVolunteersCertificatesPanels.tsx` | 186 | All unit staff roles (including `programme_officer`) could export bulk CSV spreadsheets containing student registration numbers, mobile numbers, emails, and donor contact records. | High | Fixed | Added `canExportSensitiveData(role)` to restrict bulk volunteer PII CSV, blood donor CSV, and participant email column exports strictly to `admin` and `super_admin` roles. |
| Unverified Email & Idle Sessions | `src/firebase/AuthContext.tsx` | 106 | Protected portals did not automatically enforce `emailVerified` or expire idle signed-in sessions after inactivity. | Medium | Fixed | Added an `emailVerified` gate that immediately signs out unverified accounts and introduced a 30-minute inactivity timeout that clears cached portal session data cleanly. |
| Missing Storage Security Rules | `storage.rules` | 1 | No Firebase Storage rules file existed to restrict uploaded volunteer documents, avatars, or internal administrative templates. | High | Fixed | Authored `storage.rules` with default-deny fallback, verified-email owner confinement for `/volunteers/{uid}`, public read-only approved assets, size caps, and strict MIME allowlists. |
| Super Admin Account Protection & URL Rules | `firestore.rules` | 502 | Unit admins could update `super_admin` user account documents, and URL/email checks inside rules were permissive strings rather than format-checked patterns. | Medium | Fixed | Blocked non-super-admins from updating existing `super_admin` records and added `isValidEmail()` plus `isSafeHttpOrRelativeUrl()` validation inside `firestore.rules` (deployed cleanly). |
| Missing Portal Error Catch & Profile URL Check | `src/pages/VolunteerPortalPage.tsx` | 133 | Volunteer profile saves, event registrations, and notification reads lacked inline field validation and surfaced errors inconsistently. | Low | Fixed | Added `validateVolunteerProfileUpdate()` field validation (rejecting invalid phone numbers and non-HTTP/HTTPS URLs) and wrapped every portal async handler in accessible `try/catch` error alerts. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Live Firebase Token Verification | `src/utils/portalApi.ts` | Attaches a fresh `X-Firebase-ID-Token` automatically on protected Admin/Coordinator/Session API calls, while `server.ts` enforces live UID and Firestore profile validation on every request. |
| Privacy & Terms Rendering | `src/pages/LegalPages.tsx` | Renders CMS-editable bilingual policies paragraph-by-paragraph via `parsePolicyParagraphs()` with plain React text nodes and no raw HTML injection. |
| Spreadsheet Export Safety | `src/utils/validation.ts` | Escapes leading formula triggers (`=`, `+`, `-`, `@`, tab, CR) in `sanitizeCsvCell()` across all staff CSV exports. |
| Zero Hardcoded Secrets | `src/firebase/config.ts` | Loads Firebase client configuration from `firebase-applet-config.json` and Google Maps credentials via environment/Cloud configuration; zero private credentials exist in client source. |
| Certificate Verification Privacy | `src/utils/validation.ts` | `toPublicCertificateVerification()` omits private Firebase UIDs, internal volunteer IDs, phone numbers, and emails from `certificateVerifications`. |
| Security HTTP Headers | `server.ts` | Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups` while preserving AI Studio iframe compatibility. |
| Transitive Dependency Audit | `package.json` | Audited lockfile dependencies (`bun audit`); 2 advisories exist solely inside `@grpc/grpc-js` (Node gRPC transport transitive under `firebase`, unused by browser web SDK transport). |

---

## PoC Verification

### 1. Public Form Spam & Burst Flood Throttling

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Rate Limiting & Automated Spam Guard |
| Impact | High |
| Affected File | `server.ts:55` |
| Test Scenario | `POST /api/security/check-submission` with populated honeypot `"http://spam.example"`, rapid dwell `<1500ms`, and 6 consecutive burst requests from the same client IP (`action: "register"`). |

#### How It Was Fixed
Implemented an Express security gateway route (`server.ts:55-99`) backed by `SlidingWindowRateLimiter` and `evaluateSpamSubmission` (`src/utils/security.ts`), combined with hidden honeypot inputs (`name="website"`, `tabIndex={-1}`) and `formLoadedAt` timestamps on `VolunteerRegistrationPage.tsx`, `BloodDonationPage.tsx`, and `ContactPage.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Public submit or tracker call enters `verifySubmissionSecurity` (`src/firebase/services.ts:66`) | Dispatches preflight POST to `/api/security/check-submission` |
| 2 | `evaluateSpamSubmission` (`server.ts:70`) inspects `honeypot` and `now - formLoadedAt` | Populated honeypot or `<1500ms` submission returns HTTP `400` |
| 3 | `limiter.checkAndRecord` (`server.ts:83`) checks sliding window (`5 req / 15m` for forms, `25 req / 5m` for lookups) | 6th request returns HTTP `429` with `Retry-After` header before Firestore write executes |

#### Conclusion
**Fix Verified** - Automated spam submissions and flood bursts are rejected cleanly before touching Firestore collections.

---

### 2. Hidden Team Directory Email Leakage

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unintended Personal Data Exposure |
| Impact | Medium |
| Affected File | `firestore.rules:348` |
| Test Scenario | Creating or updating a `teamMembers` document with `showEmailPublicly: false` and `email: "officer@example.com"`. |

#### How It Was Fixed
Updated `AdminTeamPanel.handleSave` (`src/components/admin/AdminCmsCommsPanels.tsx:649`) to persist an empty string when `showEmailPublicly` is unchecked, and added an explicit Firestore rule check (`firestore.rules:348`) rejecting any write where `email` is non-empty while `showEmailPublicly == false`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Staff saves a team member with `showEmailPublicly: false` | `AdminTeamPanel` sets `email: ''` before calling `upsertDocument` |
| 2 | Even on a direct Firestore write bypassing UI, `isValidTeamMember(incoming())` (`firestore.rules:348`) runs | Checks `(data.showEmailPublicly == true \|\| !('email' in data) \|\| data.email == '')` |
| 3 | Non-empty email with `showEmailPublicly: false` evaluates `false` | **Write Denied by Firestore Rules** |

#### Conclusion
**Fix Verified** - Staff emails marked non-public cannot be stored in or served from the public `teamMembers` collection.

---

### 3. Sensitive Data Export Role Restriction

#### Summary
| Field | Value |
|---|---|
| Issue Type | Overly Broad Staff Data Export Permission |
| Impact | High |
| Affected File | `src/utils/security.ts:110` |
| Test Scenario | Signed-in `programme_officer` viewing Volunteer Directory, Confidential Blood Donors, or Event Participant Registrations attempts bulk CSV export of personal emails/phones/registration numbers. |

#### How It Was Fixed
Added `canExportSensitiveData(role)` (`src/utils/security.ts:110`), passed `canExportSensitive` from `AdminDashboardPage.tsx`, and restricted full volunteer PII CSV, blood donor CSV, and participant email column exports strictly to `admin` and `super_admin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `AdminDashboardPage` (`src/pages/AdminDashboardPage.tsx:105`) computes `canExportSensitive = canExportSensitiveData(role)` | Evaluates `false` for `programme_officer` |
| 2 | `AdminVolunteersPanel` (`AdminVolunteersCertificatesPanels.tsx:186`) & `AdminCommunicationsPanel` (`AdminCmsCommsPanels.tsx:1144`) check `canExportSensitive` | Renders "Bulk PII Export: Admin Only" notice instead of export button |
| 3 | `AdminEventsPanel` (`AdminProgramsPanels.tsx:790`) checks `canExportSensitive` | Strips personal `email` column from event roster CSV for non-admins |

#### Conclusion
**Fix Verified** - Bulk exports containing sensitive student and blood donor PII are restricted to unit Admins and Super Admins.

---

### 4. Volunteer Portal Profile Validation & Unsafe URL Defense

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Field Validation & Unsafe Photo URL Scheme |
| Impact | Low |
| Affected File | `src/pages/VolunteerPortalPage.tsx:133` |
| Test Scenario | Volunteer submits profile update with `mobile: "123"` and `photoUrl: "javascript:alert(1)"`. |

#### How It Was Fixed
Created `validateVolunteerProfileUpdate` (`src/utils/security.ts:137`) and enforced both client validation + `try/catch` error alerts in `VolunteerPortalPage.tsx:138`, paired with `isSafeHttpOrRelativeUrl` in `firestore.rules:24` & `firestore.rules:174`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Input enters `handleSaveProfile` (`src/pages/VolunteerPortalPage.tsx:133`) | Invokes `validateVolunteerProfileUpdate` |
| 2 | `photoUrl` scheme check (`src/utils/security.ts:125`) rejects `javascript:` and `mobile` regex rejects `<10` digits | Populates `profileErrors` and aborts Firestore write |
| 3 | Firestore rules (`firestore.rules:174`) independently check `isSafeHttpOrRelativeUrl(data.photoUrl)` | **Blocked at Both Client & Database Layers** |

#### Conclusion
**Fix Verified** - Malformed profile inputs and unsafe URL schemes are rejected before rendering or persisting.

---

### 5. Rate-Limit Spoofing via `X-Forwarded-For` Header

#### Summary
| Field | Value |
|---|---|
| Issue Type | Rate-Limit Bypass via Untrusted Proxy Header |
| Impact | High |
| Affected File | `server.ts:233` |
| Test Scenario | Sending 6 rapid `POST /api/security/check-submission` (`action: "contact"`) requests with rotating `X-Forwarded-For: 203.0.113.<N>` headers from the same host. |

#### How It Was Fixed
Removed manual leftmost parsing of `req.headers['x-forwarded-for']` in `resolveClientIp()` (`server.ts:233`), delegating IP resolution directly to Express's `trust proxy = 1` setting (`req.ip`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with forged `X-Forwarded-For` arrives at Express (`app.set('trust proxy', 1)`) | Express ignores untrusted leftmost header hops in `req.ip` |
| 2 | Handler invokes `resolveClientIp(req)` (`server.ts:233`) | Returns consistent `req.ip` bucket key regardless of forged header |
| 3 | `limiter.checkAndRecord` reaches quota (`server.ts:289`) | **6th Request Blocked with HTTP 429** |

#### Conclusion
**Fix Verified** - Rotating forged `X-Forwarded-For` headers no longer bypasses rate limiting on public or administrative endpoints.

---

### 6. Merchandise Order Payment Mode & Tracker Consistency Enforcement

#### Summary
| Field | Value |
|---|---|
| Issue Type | Improper Checkout Mode & Token Validation in Database Rules |
| Impact | High |
| Affected File | `firestore.rules:1110` |
| Test Scenario | Submitting a `merchandiseOrders` document with `paymentMode: "test"` while `storeSettings.testMode == false`, or writing `paymentMode: "live"` with a synthetic `"test_pay_..."` token. |

#### How It Was Fixed
Extended `merchandiseOrders` creation rules (`firestore.rules:1110-1164`) to inspect `siteContent/storeSettings` (`storeEnabled`, `codEnabled`, `testMode`), require official Razorpay `order_...`/`pay_...`/64-hex signature formats for `'live'` payments, and match `merchandiseOrderTrackers` total and status via `getAfter`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Direct Firestore write attempts to create a `merchandiseOrders` record | Enters `allow create` rule (`firestore.rules:1110`) |
| 2 | Rule validates `storeSettings` flags and matches live vs. test token format | Synthetic token in `'live'` mode or `'test'` mode while `testMode == false` evaluates `false` |
| 3 | Cross-collection `getAfter` verifies tracker `totalINR == incoming().totalINR` | **Forged Order Rejected by Firestore Rules** |

#### Conclusion
**Fix Verified** - Database rules reject mismatched store modes, malformed payment tokens, and inconsistent order totals.

---

### 7. Collaborator External Link Scheme Guard

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated External Link Scheme |
| Impact | Medium |
| Affected File | `src/pages/HomePage.tsx:525` |
| Test Scenario | Rendering a collaborator entry whose `websiteUrl` contains `"javascript:alert(1)"`. |

#### How It Was Fixed
Added `isSafeUrl(partner.websiteUrl)` validation inside `HomePage.tsx:525` before rendering `<a href={safeWebsiteUrl}>`, falling back to a non-clickable card when a URL fails protocol validation.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `HomePage` maps `visibleCollaborators` (`src/pages/HomePage.tsx:524`) | Evaluates `isSafeUrl(partner.websiteUrl)` |
| 2 | `isSafeUrl` checks `http:` / `https:` / relative `/` (`src/utils/validation.ts`) | Rejects `javascript:` and sets `safeWebsiteUrl = ''` |
| 3 | Conditional JSX renders static `<div>` card without `<a>` tag | **Unsafe Link Neutralized** |

#### Conclusion
**Fix Verified** - Unsafe URL protocols cannot be rendered as clickable collaborator links.

