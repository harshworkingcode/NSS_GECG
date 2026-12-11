import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../firebase/AuthContext';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../../firebase/config';
import {
  createAdminAccountInFirestore,
  deleteAdminAccountInFirestore,
  extractFriendlyFirebaseError,
  getGlobalPermissionsFromFirestore,
  listAdminAccountsFromFirestore,
  saveGlobalPermissionsToFirestore,
  updateAdminAccountInFirestore,
  type FirestoreAdminAccountRecord,
} from '../../firebase/adminRbacService';
import {
  ADMIN_PERMISSION_DEFINITIONS,
  DEFAULT_ADMIN_PERMISSIONS,
  normalizeAdminPermissionMap,
  normalizeAdminPermissionOverrides,
  resolveEffectiveAdminPermissions,
  type AdminPermissionKey,
  type AdminPermissionMap,
  type AdminPermissionOverrides,
} from '../../utils/adminPermissions';
import { portalFetch } from '../../utils/portalApi';
import type { PublicAdminAccountSummary } from '../../utils/rbacAuth';

interface AdminManagementPanelProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminManagementPanel: React.FC<AdminManagementPanelProps> = ({ onFeedback }) => {
  const {
    user,
    role,
    initialSetupLocked,
    isSuperAdmin,
    loading: authLoading,
    authError,
    signInWithGoogle,
    claimInitialSuperAdmin,
    logout: firebaseLogout,
  } = useAuth();

  const [accounts, setAccounts] = useState<FirestoreAdminAccountRecord[]>([]);
  const [legacyAccounts, setLegacyAccounts] = useState<PublicAdminAccountSummary[]>([]);
  const [globalPermissions, setGlobalPermissions] = useState<AdminPermissionMap>({
    ...DEFAULT_ADMIN_PERMISSIONS,
  });
  const [loading, setLoading] = useState(false);
  const [savingGlobalPerms, setSavingGlobalPerms] = useState(false);

  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [claimingBootstrap, setClaimingBootstrap] = useState(false);
  const [bootstrapKey, setBootstrapKey] = useState('');
  const [setupKeyRequired, setSetupKeyRequired] = useState(false);

  const [newAdminId, setNewAdminId] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingAccount, setEditingAccount] = useState<FirestoreAdminAccountRecord | null>(null);
  const [editAdminId, setEditAdminId] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPasscode, setEditPasscode] = useState('');
  const [editDisabled, setEditDisabled] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [overrideTarget, setOverrideTarget] = useState<FirestoreAdminAccountRecord | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<AdminPermissionOverrides>({});
  const [savingOverrides, setSavingOverrides] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FirestoreAdminAccountRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/bootstrap-policy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { setupKeyRequired?: boolean } | null) => {
        if (!cancelled && data) {
          setSetupKeyRequired(Boolean(data.setupKeyRequired));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const loadAdminsAndPermissions = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    try {
      const [fsAccounts, fsGlobalPerms, legacyRes] = await Promise.all([
        listAdminAccountsFromFirestore(),
        getGlobalPermissionsFromFirestore(),
        portalFetch<{ accounts?: PublicAdminAccountSummary[] }>('/api/superadmin/admins').catch(
          () => ({ accounts: [] })
        ),
      ]);
      setAccounts(fsAccounts);
      setGlobalPermissions(fsGlobalPerms);

      const firestoreIds = new Set(fsAccounts.map((a) => a.adminId));
      const pendingLegacy = (legacyRes.accounts || []).filter(
        (leg) => !firestoreIds.has(String(leg.adminId || '').toUpperCase())
      );
      setLegacyAccounts(pendingLegacy);
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, onFeedback]);

  useEffect(() => {
    if (isSuperAdmin) {
      void loadAdminsAndPermissions();
    }
  }, [isSuperAdmin, loadAdminsAndPermissions]);

  const handleLinkSuperadminGoogle = async () => {
    setLinkingGoogle(true);
    try {
      await signInWithGoogle();
    } finally {
      setLinkingGoogle(false);
    }
  };

  const handleActivateBootstrapSuperadmin = async () => {
    setClaimingBootstrap(true);
    try {
      await claimInitialSuperAdmin(bootstrapKey);
      onFeedback('Superadmin Firebase role activated and locked in Firestore.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to activate Superadmin role.', true);
    } finally {
      setClaimingBootstrap(false);
    }
  };

  const handleToggleGlobalPermission = (key: AdminPermissionKey) => {
    setGlobalPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSaveGlobalPermissions = async () => {
    if (!user) return;
    setSavingGlobalPerms(true);
    try {
      const saved = await saveGlobalPermissionsToFirestore(globalPermissions, user.uid);
      setGlobalPermissions(saved);
      onFeedback('Saved Website & Module Edit Permissions permanently to Firestore.');
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setSavingGlobalPerms(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || creating) return;
    const cleanedId = newAdminId.trim().toUpperCase();
    const cleanedName = newDisplayName.trim();
    if (!cleanedId || cleanedName.length < 2 || newPasscode.length < 6) {
      onFeedback(
        'Provide a valid Admin ID (3–40 chars), Display Name, and Passcode (min 6 characters).',
        true
      );
      return;
    }

    setCreating(true);
    try {
      const created = await createAdminAccountInFirestore({
        adminId: cleanedId,
        displayName: cleanedName,
        passcode: newPasscode,
        actorUid: user.uid,
      });
      setAccounts((prev) => [created, ...prev]);
      setLegacyAccounts((prev) => prev.filter((l) => l.adminId !== created.adminId));
      setNewAdminId('');
      setNewDisplayName('');
      setNewPasscode('');
      onFeedback(`Created persistent Admin ID "${created.adminId}" in Firestore & Firebase Auth.`);
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (acc: FirestoreAdminAccountRecord) => {
    setEditingAccount(acc);
    setEditAdminId(acc.adminId);
    setEditDisplayName(acc.displayName);
    setEditPasscode('');
    setEditDisabled(acc.disabled);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !user || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await updateAdminAccountInFirestore({
        currentAccount: editingAccount,
        nextAdminId: editAdminId.trim().toUpperCase(),
        nextDisplayName: editDisplayName.trim(),
        nextDisabled: editDisabled,
        ...(editPasscode ? { nextPasscode: editPasscode } : {}),
        actorUid: user.uid,
      });
      setAccounts((prev) =>
        prev.map((a) => (a.id === editingAccount.id ? updated : a))
      );
      setEditingAccount(null);
      onFeedback(`Updated Admin account "${updated.adminId}" in Firestore.`);
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setSavingEdit(false);
    }
  };

  const openOverridesModal = (acc: FirestoreAdminAccountRecord) => {
    setOverrideTarget(acc);
    setOverrideDraft(normalizeAdminPermissionOverrides(acc.permissionOverrides));
  };

  const handleSetAccountOverrideMode = (
    key: AdminPermissionKey,
    mode: 'default' | 'enable' | 'disable'
  ) => {
    setOverrideDraft((prev) => {
      const next = { ...prev };
      if (mode === 'default') {
        delete next[key];
      } else {
        next[key] = mode === 'enable';
      }
      return next;
    });
  };

  const handleSaveAccountOverrides = async () => {
    if (!overrideTarget || !user || savingOverrides) return;
    setSavingOverrides(true);
    try {
      const updated = await updateAdminAccountInFirestore({
        currentAccount: overrideTarget,
        nextPermissionOverrides: overrideDraft,
        actorUid: user.uid,
      });
      setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setOverrideTarget(null);
      onFeedback(`Saved permission overrides for Admin "${updated.adminId}" in Firestore.`);
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setSavingOverrides(false);
    }
  };

  const handleToggleDisabled = async (acc: FirestoreAdminAccountRecord) => {
    if (!user) return;
    try {
      const updated = await updateAdminAccountInFirestore({
        currentAccount: acc,
        nextDisabled: !acc.disabled,
        actorUid: user.uid,
      });
      setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      onFeedback(
        updated.disabled
          ? `Disabled "${updated.adminId}". Active sessions for this ID are now locked out.`
          : `Re-enabled "${updated.adminId}".`
      );
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteAdminAccountInFirestore({
        uid: deleteTarget.uid,
        adminId: deleteTarget.adminId,
      });
      setAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      onFeedback(`Deleted Admin account "${deleteTarget.adminId}" permanently from Firestore.`);
      setDeleteTarget(null);
    } catch (err) {
      onFeedback(extractFriendlyFirebaseError(err), true);
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-[#6B7280] flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-[#14213D]" aria-hidden="true" />
        <span>Checking Firebase Superadmin identity...</span>
      </div>
    );
  }

  if (!isSuperAdmin) {
    const canBootstrapClaim =
      Boolean(user?.emailVerified) &&
      !initialSetupLocked &&
      (setupKeyRequired || user?.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#14213D] text-[#D4A017] flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D]">
              Verify Firebase Superadmin Identity for Permanent Storage
            </h2>
            <p className="mt-1 text-xs text-[#4B5563] leading-relaxed">
              Admin accounts and module permissions are stored permanently in Firestore (not temporary
              server memory). Link your verified Google Superadmin account once to authorize direct
              Firestore reads and writes.
            </p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="text-xs text-[#D71920] bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {!user ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-[#6B7280]">
              Authorized bootstrap email:{' '}
              <span className="font-mono font-semibold text-[#14213D]">
                {BOOTSTRAP_SUPER_ADMIN_EMAIL}
              </span>
            </p>
            <button
              type="button"
              disabled={linkingGoogle}
              onClick={() => void handleLinkSuperadminGoogle()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>{linkingGoogle ? 'Signing In...' : 'Verify with Google (Superadmin)'}</span>
            </button>
          </div>
        ) : (
          <div className="bg-[#F3F5F7] border border-slate-200 rounded-xl p-4 space-y-3">
            <p className="text-xs text-[#14213D]">
              Signed into Firebase as <strong className="font-mono">{user.email}</strong> (Role:{' '}
              <span className="font-mono">{role || 'volunteer'}</span>).
            </p>
            {canBootstrapClaim ? (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <p className="text-xs text-[#4B5563]">
                  Initial Firebase Superadmin setup is unlocked. Activate your permanent Superadmin role
                  record in Firestore below.
                </p>
                {setupKeyRequired && (
                  <div>
                    <label htmlFor="admin-mgmt-bootstrap-key" className="block text-xs font-semibold text-[#14213D] mb-1">
                      Initial Setup Passcode (ADMIN_BOOTSTRAP_KEY)
                    </label>
                    <input
                      id="admin-mgmt-bootstrap-key"
                      type="password"
                      value={bootstrapKey}
                      onChange={(e) => setBootstrapKey(e.target.value)}
                      placeholder="Enter ADMIN_BOOTSTRAP_KEY"
                      className="w-full max-w-sm px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={claimingBootstrap}
                    onClick={() => void handleActivateBootstrapSuperadmin()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {claimingBootstrap ? 'Activating...' : 'Activate Superadmin in Firestore'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void firebaseLogout()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-semibold text-[#14213D] rounded-lg cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Switch Account</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#D71920] font-medium">
                  This Google account does not have the <span className="font-mono">super_admin</span>{' '}
                  role in Firestore. Switch to <span className="font-mono">{BOOTSTRAP_SUPER_ADMIN_EMAIL}</span>{' '}
                  or an assigned Superadmin Google account.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await firebaseLogout();
                    await handleLinkSuperadminGoogle();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14213D] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Switch Google Account</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const enabledGlobalCount = ADMIN_PERMISSION_DEFINITIONS.filter(
    (d) => globalPermissions[d.key]
  ).length;

  return (
    <div className="space-y-6">
      {legacyAccounts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-amber-950">
              Legacy Temporary Admin IDs Found ({legacyAccounts.length})
            </p>
            <span className="text-[11px] text-amber-800">
              Re-create below with a passcode to store permanently in Firestore
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {legacyAccounts.map((leg) => (
              <button
                key={leg.id}
                type="button"
                onClick={() => {
                  setNewAdminId(leg.adminId);
                  setNewDisplayName(leg.displayName);
                }}
                className="px-2.5 py-1 bg-white border border-amber-300 rounded text-xs font-mono font-semibold text-[#14213D] hover:bg-amber-100 cursor-pointer"
              >
                Pre-fill {leg.adminId} ({leg.displayName})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 1. Admin Account Provisioning */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
              <span>Admin Account Provisioning</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] max-w-2xl">
              Create and manage permanent Admin accounts for /admin stored in Firestore &amp; Firebase
              Authentication. Verified as{' '}
              <span className="font-mono font-semibold text-[#14213D]">{user?.email}</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminsAndPermissions()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-xs font-semibold text-[#14213D] rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleCreateAdmin} noValidate className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div>
            <label htmlFor="create-admin-id" className="block text-xs font-semibold text-[#14213D] mb-1">
              Admin ID
            </label>
            <input
              id="create-admin-id"
              type="text"
              required
              value={newAdminId}
              onChange={(e) => setNewAdminId(e.target.value.toUpperCase())}
              placeholder="NSS-ADM-01"
              className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
            />
          </div>

          <div>
            <label htmlFor="create-admin-name" className="block text-xs font-semibold text-[#14213D] mb-1">
              Display Name
            </label>
            <input
              id="create-admin-name"
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="e.g. Programme Admin"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
            />
          </div>

          <div>
            <label htmlFor="create-admin-passcode" className="block text-xs font-semibold text-[#14213D] mb-1">
              Admin Passcode
            </label>
            <div className="relative">
              <input
                id="create-admin-passcode"
                type={showNewPasscode ? 'text' : 'password'}
                required
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full pl-3 pr-9 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
              />
              <button
                type="button"
                onClick={() => setShowNewPasscode((prev) => !prev)}
                aria-label={showNewPasscode ? 'Hide passcode' : 'Show passcode'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#14213D] cursor-pointer"
              >
                {showNewPasscode ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-md transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{creating ? 'Creating...' : 'Create Admin Account'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 2. Website & Module Edit Permissions (Global Admin Controls) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
              <span>Website &amp; Module Edit Permissions</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] max-w-2xl">
              Enable or disable editing access for Admin accounts across website sections and CMS
              modules. Disabled modules lock immediately in Admin Workspace via live Firestore sync and
              return HTTP 403 on write requests.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F3F5F7] text-[#14213D] border border-slate-200">
              {enabledGlobalCount} / {ADMIN_PERMISSION_DEFINITIONS.length} Enabled
            </span>
            <button
              type="button"
              onClick={() =>
                setGlobalPermissions(
                  Object.fromEntries(
                    ADMIN_PERMISSION_DEFINITIONS.map((d) => [d.key, true])
                  ) as AdminPermissionMap
                )
              }
              className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 text-[#14213D] rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Enable All
            </button>
            <button
              type="button"
              onClick={() =>
                setGlobalPermissions(
                  Object.fromEntries(
                    ADMIN_PERMISSION_DEFINITIONS.map((d) => [d.key, false])
                  ) as AdminPermissionMap
                )
              }
              className="px-2.5 py-1.5 text-xs font-semibold border border-slate-300 text-[#14213D] rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Disable All
            </button>
            <button
              type="button"
              disabled={savingGlobalPerms || loading}
              onClick={() => void handleSaveGlobalPermissions()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#B51218] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingGlobalPerms ? 'Saving...' : 'Save Permissions'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ADMIN_PERMISSION_DEFINITIONS.map((def) => {
            const enabled = globalPermissions[def.key];
            return (
              <div
                key={def.key}
                className={`border rounded-xl p-4 flex items-start justify-between gap-4 transition-colors ${
                  enabled
                    ? 'bg-white border-slate-200'
                    : 'bg-slate-50/90 border-slate-200/90'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading text-sm font-semibold text-[#14213D]">
                      {def.label}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        enabled
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-[#D71920] border-red-200'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
                    {def.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${def.label} for Admins`}
                  onClick={() => handleToggleGlobalPermission(def.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    enabled
                      ? 'bg-emerald-600 border-emerald-700'
                      : 'bg-slate-300 border-slate-400'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Existing Admin Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-base font-bold text-[#14213D]">
            Admin Accounts ({accounts.length})
          </h3>
          <span className="text-xs text-[#6B7280]">
            Stored permanently in Firestore · Auth via Firebase Authentication
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">Loading admin accounts from Firestore...</div>
        ) : accounts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">
            No permanent Admin accounts in Firestore yet. Create an Admin ID above to grant /admin access.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Admin ID</th>
                  <th className="px-4 py-3">Display Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Module Access</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => {
                  const overrides = normalizeAdminPermissionOverrides(acc.permissionOverrides);
                  const overrideCount = Object.keys(overrides).length;
                  const effective = resolveEffectiveAdminPermissions(globalPermissions, overrides);
                  const effectiveEnabled = ADMIN_PERMISSION_DEFINITIONS.filter(
                    (d) => effective[d.key]
                  ).length;

                  return (
                    <tr key={acc.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-[#14213D]">
                        {acc.adminId}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#252525]">
                        {acc.displayName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            acc.disabled
                              ? 'bg-red-50 text-[#D71920] border-red-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {acc.disabled ? (
                            <Ban className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <UserCheck className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{acc.disabled ? 'Disabled' : 'Active'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#14213D]">
                            {effectiveEnabled}/{ADMIN_PERMISSION_DEFINITIONS.length} active
                          </span>
                          {overrideCount > 0 ? (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              {overrideCount} custom
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#6B7280]">Global default</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280]">
                        {acc.lastLoginAt ? acc.lastLoginAt.slice(0, 10) : 'Never signed in'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openOverridesModal(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 text-[#14213D] hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Permissions</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 text-[#14213D] hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit / Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleDisabled(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 text-[#14213D] hover:bg-slate-100 rounded cursor-pointer"
                        >
                          {acc.disabled ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Enable</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                              <span>Disable</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(acc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#D71920] hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Per-Admin Permission Overrides Modal */}
      {overrideTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="override-admin-perms-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-[#14213D] px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 id="override-admin-perms-title" className="font-heading text-base font-bold">
                  Permissions for {overrideTarget.adminId}
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Override global defaults for {overrideTarget.displayName}. Choose Global Default,
                  Force Enable, or Force Disable per module.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                aria-label="Close permissions modal"
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-2.5">
              {ADMIN_PERMISSION_DEFINITIONS.map((def) => {
                const hasCustom = def.key in overrideDraft;
                const mode: 'default' | 'enable' | 'disable' = !hasCustom
                  ? 'default'
                  : overrideDraft[def.key]
                    ? 'enable'
                    : 'disable';
                const globalStateLabel = globalPermissions[def.key] ? 'Enabled' : 'Disabled';

                return (
                  <div
                    key={def.key}
                    className="border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F3F5F7]/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#14213D]">{def.label}</p>
                      <p className="text-[11px] text-[#6B7280] mt-0.5">
                        Global default: <strong>{globalStateLabel}</strong>
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSetAccountOverrideMode(def.key, 'default')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                          mode === 'default'
                            ? 'bg-[#14213D] text-white'
                            : 'text-[#4B5563] hover:text-[#14213D]'
                        }`}
                      >
                        Default
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetAccountOverrideMode(def.key, 'enable')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                          mode === 'enable'
                            ? 'bg-emerald-600 text-white'
                            : 'text-[#4B5563] hover:text-emerald-700'
                        }`}
                      >
                        Enable
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetAccountOverrideMode(def.key, 'disable')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                          mode === 'disable'
                            ? 'bg-[#D71920] text-white'
                            : 'text-[#4B5563] hover:text-[#D71920]'
                        }`}
                      >
                        Disable
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setOverrideDraft({})}
                className="px-3 py-1.5 text-xs font-semibold text-[#14213D] border border-slate-300 rounded-lg hover:bg-white cursor-pointer"
              >
                Reset All to Global Default
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingOverrides}
                  onClick={() => void handleSaveAccountOverrides()}
                  className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {savingOverrides ? 'Saving...' : 'Save Admin Permissions'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit / Passcode Reset Modal */}
      {editingAccount && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-admin-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="bg-[#14213D] px-5 py-4 text-white flex items-center justify-between">
              <h3 id="edit-admin-modal-title" className="font-heading text-base font-bold">
                Update Admin Account
              </h3>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                aria-label="Close modal"
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label htmlFor="edit-admin-id" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Admin ID
                </label>
                <input
                  id="edit-admin-id"
                  type="text"
                  required
                  value={editAdminId}
                  onChange={(e) => setEditAdminId(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label htmlFor="edit-admin-name" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Display Name
                </label>
                <input
                  id="edit-admin-name"
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label htmlFor="edit-admin-pass" className="block text-xs font-semibold text-[#14213D] mb-1">
                  Reset Passcode (leave blank to keep existing)
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="edit-admin-pass"
                    type="password"
                    value={editPasscode}
                    onChange={(e) => setEditPasscode(e.target.value)}
                    placeholder="Enter new passcode (min 6 chars)"
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                <input
                  type="checkbox"
                  checked={editDisabled}
                  onChange={(e) => setEditDisabled(e.target.checked)}
                />
                <span>Disable this Admin account</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Admin Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/55 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-admin-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
            <h3 id="delete-admin-title" className="font-heading text-base font-bold text-[#14213D]">
              Delete Admin Account?
            </h3>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Permanently revoke access and delete Admin ID{' '}
              <strong className="font-mono text-[#14213D]">{deleteTarget.adminId}</strong> (
              {deleteTarget.displayName}) from Firestore?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-[#4B5563] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold bg-[#D71920] hover:bg-[#B51218] text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Admin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
