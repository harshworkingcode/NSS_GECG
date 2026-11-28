# Deployment & Super Admin Setup Guide — NSS GEC Godda Platform

This guide provides complete, production-ready instructions to configure Firebase Authentication, provision the initial Super Admin securely, manage institutional roles, and deploy the **NSS Government Engineering College Godda** platform.

---

## Architecture Summary

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`src/`).
- **Backend Gateway (`server.ts`):** Express + Node.js serving the Vite SPA (`dist/`), `/api/health`, `/api/security/check-submission` (sliding-window rate limiting & anti-spam), `/api/admin/bootstrap-policy`, `/api/admin/verify-session` (Firebase Admin SDK `verifyIdToken()`), `/api/admin/authorize-bootstrap`, `/robots.txt`, and dynamic `/sitemap.xml`.
- **Database & Auth:** Cloud Firestore (`ai-studio-8b01ffed-0a0f-4b6c-9fa6-137273a481f2`) and Firebase Authentication (`Email/Password` and `Google`).
- **One-Time Setup Lock (`system/superAdminSetup`):** Once the first Super Admin is provisioned, `system/superAdminSetup.initialized` is atomically set to `true` and initial web/CLI provisioning is permanently locked unless an operator runs an explicit `--maintenance-reset` procedure.
- **Role Hierarchy:** `super_admin` -> `admin` -> `programme_officer` -> `volunteer`.
- **Mapping:** Google Maps Platform (`VITE_GOOGLE_MAPS_API_KEY`).

---

## 10-Step First Super Admin Setup & Deployment Procedure

> **Important:** No Super Admin account is pre-created by default. Complete the steps below before granting unit administrators access to `/admin/dashboard`.

### Step 1: Verify Firebase Project Configuration
1. Confirm `firebase-applet-config.json` points to your active Firebase project (`projectId: "bionic-airfoil-cw2pc"`, `firestoreDatabaseId: "ai-studio-8b01ffed-0a0f-4b6c-9fa6-137273a481f2"`).
2. Install dependencies on your operator machine or deployment environment:
   ```bash
   npm ci
   ```

### Step 2: Enable Email/Password & Google Authentication in Firebase Console
1. Open **Firebase Console -> Authentication -> Sign-in method**.
2. Enable **Email/Password** (required for `/admin/login` and `/admin/forgot-password`).
3. Enable **Google** (required for Institutional SSO sign-in on `/admin/login` and `/volunteer`).
4. Under **Authentication -> Settings -> Authorized domains**, add `localhost`, your Cloud Run `*.run.app` hostname, and your custom domain (e.g., `nss.gecgodda.ac.in`).

### Step 3: Deploy Firestore & Storage Security Rules
Verify that `firestore.rules` passes ESLint security checks, then deploy both Firestore and Storage rules:
```bash
npx eslint firestore.rules
firebase login
firebase use bionic-airfoil-cw2pc
firebase deploy --only firestore:rules,storage
```

### Step 4: Configure Server & Environment Variables
Review `.env.example` and configure your hosting environment (or Cloud Run secrets):

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (defaults to `3000`). |
| `NODE_ENV` | Set to `production` in deployment. |
| `APP_URL` | Canonical production URL used in `/robots.txt` and `/sitemap.xml`. |
| `VITE_GOOGLE_MAPS_API_KEY` | HTTP-referrer-restricted Google Maps JS API key. |
| `VITE_BOOTSTRAP_SUPER_ADMIN_EMAIL` | Designated bootstrap Super Admin email if using the one-time web flow without a passcode. |
| `ADMIN_BOOTSTRAP_KEY` | Optional server-side one-time passcode validated via timing-safe SHA-256 comparison during initial web setup. |

> Never commit `.env` files or Firebase service account JSON files to version control.

### Step 5: Provision the First Super Admin (Recommended: Firebase Admin SDK CLI)
Download a Firebase Admin SDK Service Account JSON key from **Firebase Console -> Project Settings -> Service accounts -> Generate new private key**, store it securely outside the repo, and run:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json \
  npm run admin:provision -- \
  --email "your-super-admin@gecgodda.ac.in" \
  --password "YourStrongPassword123!" \
  --display-name "NSS Super Admin"
```

This trusted backend script:
- Creates or updates the Firebase Auth user with `emailVerified: true`.
- Assigns Firebase Auth Custom Claims `{ role: 'super_admin', staff: true }`.
- Atomically creates `admins/{uid}` (`role: 'super_admin'`), `users/{uid}`, and locks `system/superAdminSetup` (`initialized: true`).

**Alternative (One-Time Web Provisioning when `ADMIN_BOOTSTRAP_KEY` or `VITE_BOOTSTRAP_SUPER_ADMIN_EMAIL` is used):**
1. Visit `/admin/login` while `system/superAdminSetup` is unlocked and select **First Super Admin Setup**.
2. Create the initial account and click the Firebase verification email link.
3. Return to `/admin/login` (and enter `ADMIN_BOOTSTRAP_KEY` if configured) -> click **Activate Super Admin & Lock Setup**.

### Step 6: Verify Initial Setup Lock & Super Admin Privileges
Verify via the CLI `--verify-only` flag that custom claims, Firestore records, and the lock document are active:
```bash
GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json \
  npm run admin:provision -- --verify-only --email "your-super-admin@gecgodda.ac.in"
```
Expected output:
- `Initial Setup Locked: YES`
- `Email Verified: true`
- `Custom Claims: {"role":"super_admin","staff":true}`
- `Admin Record Exists: true`

Once locked, the **First Super Admin Setup** tab automatically disappears from `/admin/login`, `firestore.rules` rejects further bootstrap claims, and `npm run admin:provision` aborts unless `--maintenance-reset` is explicitly passed.

### Step 7: Sign In & Run Live Session Verification
1. Navigate to `/admin/login` and sign in with your verified Super Admin credentials (you are redirected to `/admin/dashboard`).
2. Open **Roles & Languages** -> click **Verify Server Session** to confirm `/api/admin/verify-session` cryptographically validates your Firebase ID token against project `bionic-airfoil-cw2pc`.
3. Open **Website Content & Stats** (`AdminContentPanel`) to configure the official NSS emblem URL, contact details, bilingual legal pages, and unit stats.

### Step 8: Add & Manage Authorised Administrators & Programme Officers
1. Have each authorized staff member sign in once (at `/admin/login` or `/volunteer`) with a verified email so their `users/{uid}` directory entry exists.
2. Sign in as `super_admin` -> open `/admin/dashboard` -> **Roles & Languages** -> **Load Signed-In Users**.
3. Assign the appropriate role:
   - `super_admin`: Full platform authority, administrator creation/revocation, and setup lock management.
   - `admin`: Volunteer approvals, events, attendance, certificates, content management, and PII CSV exports.
   - `programme_officer`: Event coordination, attendance, certificate issuance, and unit oversight (without PII bulk CSV exports or Super Admin role edits).
   - `volunteer`: Revokes elevated administrative access and returns the user to standard volunteer permissions.
4. Only `super_admin` is permitted by `firestore.rules` to create, promote, demote, or remove administrator accounts in `admins/{uid}`. Self-demotion is blocked in the UI.

### Step 9: Password Recovery & Maintenance Operations
- **Password Reset:** Any administrator can reset a forgotten password at `/admin/forgot-password` (linked on `/admin/login`), which runs through `/api/security/check-submission` rate limiting (`admin_password_reset`) before triggering Firebase `sendPasswordResetEmail`.
- **Emergency Super Admin Recovery (Operator Only):** If the sole Super Admin loses access, run the CLI with explicit maintenance authorization:
  ```bash
  GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json \
    npm run admin:provision -- --maintenance-reset --email "recovery-admin@gecgodda.ac.in"
  ```

### Step 10: Build, Test, and Deploy to Production (Cloud Run)
Run automated checks before deploying:
```bash
npm run lint
npx eslint firestore.rules
npx tsx --test src/utils/*.test.ts src/i18n/*.test.ts
npm run build
```

Deploy to Google Cloud Run:
```bash
gcloud run deploy nss-gec-godda \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars NODE_ENV=production,APP_URL=https://YOUR_SERVICE_URL
```

After deployment:
1. Add the production Cloud Run URL to **Firebase Authentication -> Authorized domains** and your Google Maps HTTP referrer allowlist.
2. Delete or store offline any temporary local service-account JSON key.
3. Verify `GET /api/health`, `/admin/login`, `/admin/forgot-password`, and confirm unauthenticated `/admin/dashboard` redirects to `/admin/login`.
