import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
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

export interface PublicAdminAccountSummary {
  id: string;
  adminId: string;
  displayName: string;
  disabled: boolean;
  permissionOverrides?: AdminPermissionOverrides;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface AdminManagementPanelProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminManagementPanel: React.FC<AdminManagementPanelProps> = ({ onFeedback }) => {
  const [accounts, setAccounts] = useState<PublicAdminAccountSummary[]>([]);
  const [globalPermissions, setGlobalPermissions] = useState<AdminPermissionMap>({
    ...DEFAULT_ADMIN_PERMISSIONS,
  });
  const [loading, setLoading] = useState(true);
  const [savingGlobalPerms, setSavingGlobalPerms] = useState(false);

  const [newAdminId, setNewAdminId] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingAccount, setEditingAccount] = useState<PublicAdminAccountSummary | null>(null);
  const [editAdminId, setEditAdminId] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPasscode, setEditPasscode] = useState('');
  const [editDisabled, setEditDisabled] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [overrideTarget, setOverrideTarget] = useState<PublicAdminAccountSummary | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<AdminPermissionOverrides>({});
  const [savingOverrides, setSavingOverrides] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PublicAdminAccountSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdminsAndPermissions = useCallback(async () => {
    setLoading(true);
    try {
      const [adminsRes, permsRes] = await Promise.all([
        portalFetch<{ accounts: PublicAdminAccountSummary[] }>('/api/superadmin/admins'),
        portalFetch<{ globalPermissions?: AdminPermissionMap }>('/api/superadmin/permissions'),
      ]);
      setAccounts(adminsRes.accounts || []);
      if (permsRes.globalPermissions) {
        setGlobalPermissions(
          normalizeAdminPermissionMap(permsRes.globalPermissions, DEFAULT_ADMIN_PERMISSIONS)
        );
      }
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to load admin accounts.', true);
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void loadAdminsAndPermissions();
  }, [loadAdminsAndPermissions]);

  const handleToggleGlobalPermission = (key: AdminPermissionKey) => {
    setGlobalPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSaveGlobalPermissions = async () => {
    setSavingGlobalPerms(true);
    try {
      const res = await portalFetch<{
        globalPermissions: AdminPermissionMap;
        accounts?: PublicAdminAccountSummary[];
      }>('/api/superadmin/permissions', {
        method: 'PUT',
        body: JSON.stringify({ globalPermissions }),
      });
      setGlobalPermissions(
        normalizeAdminPermissionMap(res.globalPermissions, DEFAULT_ADMIN_PERMISSIONS)
      );
      if (Array.isArray(res.accounts)) {
        setAccounts(res.accounts);
      }
      onFeedback('Saved Website & Module Edit Permissions for Admin accounts.');
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Failed to save Admin permissions.',
        true
      );
    } finally {
      setSavingGlobalPerms(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const res = await portalFetch<{ account: PublicAdminAccountSummary }>(
        '/api/superadmin/admins',
        {
          method: 'POST',
          body: JSON.stringify({
            adminId: cleanedId,
            displayName: cleanedName,
            passcode: newPasscode,
          }),
        }
      );
      setAccounts((prev) => [res.account, ...prev]);
      setNewAdminId('');
      setNewDisplayName('');
      setNewPasscode('');
      onFeedback(`Created Admin ID "${res.account.adminId}".`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to create Admin account.', true);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (acc: PublicAdminAccountSummary) => {
    setEditingAccount(acc);
    setEditAdminId(acc.adminId);
    setEditDisplayName(acc.displayName);
    setEditPasscode('');
    setEditDisabled(acc.disabled);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setSavingEdit(true);
    try {
      const res = await portalFetch<{ account: PublicAdminAccountSummary }>(
        `/api/superadmin/admins/${encodeURIComponent(editingAccount.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            adminId: editAdminId.trim().toUpperCase(),
            displayName: editDisplayName.trim(),
            disabled: editDisabled,
            ...(editPasscode ? { passcode: editPasscode } : {}),
          }),
        }
      );
      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      setEditingAccount(null);
      onFeedback(`Updated Admin account "${res.account.adminId}".`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update Admin account.', true);
    } finally {
      setSavingEdit(false);
    }
  };

  const openOverridesModal = (acc: PublicAdminAccountSummary) => {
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
    if (!overrideTarget) return;
    setSavingOverrides(true);
    try {
      const res = await portalFetch<{ account: PublicAdminAccountSummary }>(
        `/api/superadmin/admins/${encodeURIComponent(overrideTarget.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ permissionOverrides: overrideDraft }),
        }
      );
      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      setOverrideTarget(null);
      onFeedback(`Saved permission overrides for Admin "${res.account.adminId}".`);
    } catch (err) {
      onFeedback(
        err instanceof Error ? err.message : 'Unable to update per-Admin permissions.',
        true
      );
    } finally {
      setSavingOverrides(false);
    }
  };

  const handleToggleDisabled = async (acc: PublicAdminAccountSummary) => {
    try {
      const res = await portalFetch<{ account: PublicAdminAccountSummary }>(
        `/api/superadmin/admins/${encodeURIComponent(acc.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ disabled: !acc.disabled }),
        }
      );
      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      onFeedback(
        res.account.disabled
          ? `Disabled "${res.account.adminId}". Active sessions for this ID are now blocked.`
          : `Re-enabled "${res.account.adminId}".`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update admin status.', true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await portalFetch(`/api/superadmin/admins/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      setAccounts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      onFeedback(`Deleted Admin account "${deleteTarget.adminId}".`);
      setDeleteTarget(null);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to delete admin account.', true);
    } finally {
      setDeleting(false);
    }
  };

  const enabledGlobalCount = ADMIN_PERMISSION_DEFINITIONS.filter(
    (d) => globalPermissions[d.key]
  ).length;

  return (
    <div className="space-y-6">
      {/* 1. Admin Account Provisioning */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
              <span>Admin Account Provisioning</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] max-w-2xl">
              Create and manage Admin accounts for /admin. Access to website sections and Admin
              Workspace modules is controlled in real time below; Superadmin access and Admin
              account provisioning remain strictly restricted to /superadmin.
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
              modules. Disabled modules lock immediately in Admin Workspace and return HTTP 403 on
              write requests. Superadmin always keeps full unrestricted access.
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
            Passcodes are salted &amp; hashed with scrypt on the server
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">Loading admin accounts...</div>
        ) : accounts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">
            No Admin accounts created yet. Create an Admin ID above to grant /admin access.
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
              {deleteTarget.displayName})?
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
