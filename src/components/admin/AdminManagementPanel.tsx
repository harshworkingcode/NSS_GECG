import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { portalFetch } from '../../utils/portalApi';

export interface PublicAdminAccountSummary {
  id: string;
  adminId: string;
  displayName: string;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface AdminManagementPanelProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

export const AdminManagementPanel: React.FC<AdminManagementPanelProps> = ({ onFeedback }) => {
  const [accounts, setAccounts] = useState<PublicAdminAccountSummary[]>([]);
  const [loading, setLoading] = useState(true);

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

  const [deleteTarget, setDeleteTarget] = useState<PublicAdminAccountSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalFetch<{ accounts: PublicAdminAccountSummary[] }>(
        '/api/superadmin/admins'
      );
      setAccounts(res.accounts || []);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to load admin accounts.', true);
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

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
      onFeedback(`Created Admin ID "${res.account.adminId}" for coordinator access.`);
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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#14213D] flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D71920]" aria-hidden="true" />
              <span>Admin Account Provisioning</span>
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] max-w-2xl">
              Create and manage restricted coordinator accounts for /admin. Admins can only manage
              volunteers and service hours, gallery media, and routine event activities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAdmins()}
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
              placeholder="COORD-01"
              className="w-full px-3 py-2 text-xs font-mono font-semibold border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#14213D]"
            />
          </div>

          <div>
            <label htmlFor="create-admin-name" className="block text-xs font-semibold text-[#14213D] mb-1">
              Coordinator Name
            </label>
            <input
              id="create-admin-name"
              type="text"
              required
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder="e.g. Student Coordinator A"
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

      {/* Existing Admin Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-heading text-base font-bold text-[#14213D]">
            Coordinator Admin Accounts ({accounts.length})
          </h3>
          <span className="text-xs text-[#6B7280]">
            Passcodes are salted &amp; hashed with scrypt on the server
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">Loading admin accounts...</div>
        ) : accounts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">
            No coordinator Admin accounts created yet. Create an Admin ID above to grant /admin access.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F3F5F7] text-[#14213D] text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Admin ID</th>
                  <th className="px-4 py-3">Coordinator Name</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => (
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
                    <td className="px-4 py-3 text-xs tabular-nums text-[#6B7280]">
                      {acc.lastLoginAt ? acc.lastLoginAt.slice(0, 10) : 'Never signed in'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
                  Coordinator Display Name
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
