import React, { useState } from 'react';
import { ShieldCheck, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';

interface SecurityTabProps {
  onChangePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
}

export const SecurityTab: React.FC<SecurityTabProps> = ({
  onChangePassword,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    if (newPassword.length < 8) {
      setStatus({
        type: 'error',
        message: 'New password must be at least 8 characters.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatus({
        type: 'error',
        message: 'New password and confirmation do not match.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatus({
        type: 'success',
        message: 'Admin password rotated successfully.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to update password. Check your current password.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-5 flex items-center gap-2.5 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
          <ShieldCheck size={18} />
        </div>
        <div>
          <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Admin Security
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Rotate or update your restaurant admin credentials.
          </p>
        </div>
      </div>

      {status && (
        <div
          className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            status.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 size={14} />
          ) : (
            <AlertCircle size={14} />
          )}
          <span>{status.message}</span>
        </div>
      )}

      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Current Password
          </span>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            New Password
          </span>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Confirm New Password
          </span>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-600 disabled:opacity-60"
        >
          <KeyRound size={14} />
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </div>
    </form>
  );
};
