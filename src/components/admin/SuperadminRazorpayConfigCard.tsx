import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, RefreshCw, Trash2 } from 'lucide-react';
import { portalFetch } from '../../utils/portalApi';

interface SuperadminRazorpayConfigCardProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

interface RazorpayConfigStatus {
  razorpayConfigured: boolean;
  keyId: string;
  source: 'env' | 'override' | 'none';
}

export const SuperadminRazorpayConfigCard: React.FC<SuperadminRazorpayConfigCardProps> = ({
  onFeedback,
}) => {
  const [status, setStatus] = useState<RazorpayConfigStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalFetch<RazorpayConfigStatus>('/api/superadmin/razorpay');
      setStatus(res);
      setKeyId(res.keyId || '');
    } catch {
      // Leave null state safely
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyId.trim() || !keySecret.trim()) {
      onFeedback('Both Razorpay Key ID and Key Secret are required.', true);
      return;
    }
    setSaving(true);
    try {
      const res = await portalFetch<RazorpayConfigStatus>('/api/superadmin/razorpay', {
        method: 'PUT',
        body: JSON.stringify({
          keyId: keyId.trim(),
          keySecret: keySecret.trim(),
        }),
      });
      setStatus(res);
      setKeySecret('');
      onFeedback('Razorpay gateway configuration updated on the server.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save Razorpay config.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleClearOverride = async () => {
    setSaving(true);
    try {
      const res = await portalFetch<RazorpayConfigStatus>('/api/superadmin/razorpay', {
        method: 'PUT',
        body: JSON.stringify({ clearOverride: true }),
      });
      setStatus(res);
      setKeyId(res.keyId || '');
      setKeySecret('');
      onFeedback('Cleared manual Razorpay override (using environment credentials if set).');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to clear Razorpay override.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-base font-semibold text-[#14213D] flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#D71920]" aria-hidden="true" />
            <span>Razorpay Gateway Credentials (Superadmin Only)</span>
          </h3>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Secrets stay server-side only and are never returned to the browser. Environment variables take precedence over portal overrides.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-xs font-semibold text-[#14213D] rounded-md hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Check Status</span>
        </button>
      </div>

      {status && (
        <div className="bg-[#F3F5F7] border border-slate-200 rounded-lg px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className={`w-4 h-4 ${status.razorpayConfigured ? 'text-emerald-700' : 'text-amber-600'}`}
              aria-hidden="true"
            />
            <span className="font-semibold text-[#14213D]">
              Active Source:{' '}
              {status.source === 'env'
                ? 'Server Environment Variables (.env)'
                : status.source === 'override'
                  ? 'Superadmin Portal Override'
                  : 'Not Configured (Sandbox / COD mode active)'}
            </span>
          </div>
          {status.source === 'override' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleClearOverride()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D71920] hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Override</span>
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="rzp-key-id" className="block text-xs font-semibold text-[#14213D] mb-1">
            Razorpay Key ID
          </label>
          <input
            id="rzp-key-id"
            type="text"
            value={keyId}
            onChange={(e) => setKeyId(e.target.value)}
            placeholder="rzp_test_... or rzp_live_..."
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label htmlFor="rzp-key-secret" className="block text-xs font-semibold text-[#14213D] mb-1">
            Razorpay Key Secret (write-only)
          </label>
          <input
            id="rzp-key-secret"
            type="password"
            value={keySecret}
            onChange={(e) => setKeySecret(e.target.value)}
            placeholder="Enter new Key Secret to update"
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div className="sm:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#14213D] hover:bg-[#D71920] text-white text-xs font-semibold rounded-md transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Updating Credentials...' : 'Save Razorpay Override'}
          </button>
        </div>
      </form>
    </div>
  );
};
