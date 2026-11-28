#!/usr/bin/env node
/**
 * NSS GEC Godda — One-Time Initial Super Admin Provisioning & Maintenance Script
 *
 * Uses the Firebase Admin SDK to:
 *   1. Verify initial provisioning lock status (`system/superAdminSetup`).
 *   2. Create or update the Super Admin account in Firebase Authentication (verified email).
 *   3. Assign Firebase Auth custom claims `{ role: 'super_admin', staff: true }`.
 *   4. Atomically write `admins/{uid}`, `users/{uid}`, and lock `system/superAdminSetup`.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     npm run admin:provision -- --email admin@gecgodda.ac.in --display-name "NSS Coordinator"
 *
 * Options:
 *   --email <address>        Target Super Admin email address
 *   --password <secret>      Initial password (min 8 chars) if creating a new Auth user
 *   --display-name <name>    Display name stored on Firebase Auth and `users/{uid}`
 *   --verify-only            Inspect lock status, custom claims, and admin records without mutating
 *   --maintenance-reset      Explicitly override an existing `system/superAdminSetup` lock
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    email: '',
    password: '',
    displayName: '',
    maintenanceReset: false,
    verifyOnly: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--email' && argv[i + 1]) {
      args.email = String(argv[++i]).trim();
    } else if (token === '--password' && argv[i + 1]) {
      args.password = String(argv[++i]);
    } else if (token === '--display-name' && argv[i + 1]) {
      args.displayName = String(argv[++i]).trim();
    } else if (token === '--maintenance-reset') {
      args.maintenanceReset = true;
    } else if (token === '--verify-only') {
      args.verifyOnly = true;
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    }
  }
  return args;
}

function loadFirebaseConfig() {
  const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json not found in repository root.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('firebase-applet-config.json contains placeholder values. Configure a real Firebase project first.');
  }
  return raw;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(`
NSS GEC Godda — Super Admin Provisioning CLI
Flags:
  --email <email>         Super Admin email address
  --password <password>   Password (if creating a new account, min 8 characters)
  --display-name <name>   Display name (default: "NSS Super Admin")
  --verify-only           Check lock state, custom claims, and Firestore role documents
  --maintenance-reset     Explicitly authorize re-provisioning if system/superAdminSetup is already locked
`);
    process.exit(0);
  }

  const firebaseConfig = loadFirebaseConfig();
  const app = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  const auth = getAuth(app);
  const db =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);

  const lockRef = db.collection('system').doc('superAdminSetup');
  const lockSnap = await lockRef.get();
  const isLocked = lockSnap.exists && lockSnap.data()?.initialized === true;

  if (args.verifyOnly) {
    console.log(`Project ID: ${firebaseConfig.projectId}`);
    console.log(`Database ID: ${firebaseConfig.firestoreDatabaseId || '(default)'}`);
    console.log(`Initial Setup Locked: ${isLocked ? 'YES' : 'NO'}`);
    if (args.email) {
      const userRecord = await auth.getUserByEmail(args.email.trim().toLowerCase());
      const adminDoc = await db.collection('admins').doc(userRecord.uid).get();
      console.log(`User UID: ${userRecord.uid}`);
      console.log(`Email Verified: ${userRecord.emailVerified}`);
      console.log(`Custom Claims: ${JSON.stringify(userRecord.customClaims || {})}`);
      console.log(`Admin Record Exists: ${adminDoc.exists} (${JSON.stringify(adminDoc.data() || null)})`);
    }
    process.exit(0);
  }

  if (isLocked && !args.maintenanceReset) {
    console.error(
      'ABORTED: Initial Super Admin provisioning is already locked (system/superAdminSetup.initialized === true).\n' +
        'To add additional admins, sign in as the existing Super Admin at /admin/dashboard.\n' +
        'Only pass --maintenance-reset for an authorized emergency recovery procedure.'
    );
    process.exit(1);
  }

  let email = args.email;
  let password = args.password;
  let displayName = args.displayName;

  if (!email || (!password && process.stdin.isTTY)) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!email) {
        email = (await rl.question('Super Admin Email Address: ')).trim();
      }
      if (!displayName) {
        displayName = (await rl.question('Display Name [NSS Super Admin]: ')).trim() || 'NSS Super Admin';
      }
      if (!password) {
        password = await rl.question('Password (leave empty if Auth account already exists): ');
      }
    } finally {
      rl.close();
    }
  }

  email = (email || '').trim().toLowerCase();
  displayName = (displayName || 'NSS Super Admin').trim();

  if (!isValidEmail(email)) {
    throw new Error('A valid Super Admin email address is required (--email).');
  }

  let userRecord = null;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Found existing Firebase Auth account for ${email} (UID: ${userRecord.uid}).`);
    if (!userRecord.emailVerified || (displayName && userRecord.displayName !== displayName)) {
      userRecord = await auth.updateUser(userRecord.uid, {
        emailVerified: true,
        displayName: userRecord.displayName || displayName,
      });
    }
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') {
      throw err;
    }
    if (!password || password.length < 8) {
      throw new Error(
        `No existing Firebase Auth account found for ${email}. Provide --password with at least 8 characters to create it.`
      );
    }
    userRecord = await auth.createUser({
      email,
      password,
      displayName,
      emailVerified: true,
      disabled: false,
    });
    console.log(`Created verified Firebase Auth account for ${email} (UID: ${userRecord.uid}).`);
  }

  // Assign authoritative custom claims via Admin SDK
  const existingClaims = userRecord.customClaims || {};
  await auth.setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    role: 'super_admin',
    staff: true,
  });

  // Atomically sync admins/{uid}, users/{uid}, and system/superAdminSetup lock
  const batch = db.batch();
  const adminRef = db.collection('admins').doc(userRecord.uid);
  const userRef = db.collection('users').doc(userRecord.uid);
  const existingUserSnap = await userRef.get();

  batch.set(adminRef, {
    uid: userRecord.uid,
    email,
    role: 'super_admin',
    assignedBy: args.maintenanceReset ? 'admin_sdk_maintenance' : 'admin_sdk_cli',
    createdAt: FieldValue.serverTimestamp(),
  });

  if (existingUserSnap.exists) {
    batch.update(userRef, {
      email,
      displayName: existingUserSnap.data()?.displayName || displayName,
      role: 'super_admin',
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      uid: userRecord.uid,
      email,
      displayName,
      photoURL: userRecord.photoURL || '',
      role: 'super_admin',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  batch.set(lockRef, {
    docKey: 'superAdminSetup',
    initialized: true,
    provisionMethod: 'admin_sdk_cli',
    lockedAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();

  console.log('\nSuper Admin provisioning succeeded:');
  console.log(`  UID: ${userRecord.uid}`);
  console.log(`  Email: ${email}`);
  console.log(`  Custom Claims: { role: "super_admin", staff: true }`);
  console.log('  Firestore Records Updated: admins/{uid}, users/{uid}, system/superAdminSetup (locked)');
  console.log('  Next Step: Sign in at /admin/login with your email and password.');
}

main().catch((err) => {
  console.error('\nProvisioning failed:', err?.message || err);
  process.exit(1);
});
