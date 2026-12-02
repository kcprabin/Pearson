import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Save } from 'lucide-react';
import type { RestaurantProfile } from '../../types/dashboard';

interface GeneralSettingsTabProps {
  profile: RestaurantProfile;
  saving: boolean;
  onSave: (patch: Partial<RestaurantProfile>) => Promise<unknown>;
}

export const GeneralSettingsTab: React.FC<GeneralSettingsTabProps> = ({
  profile,
  saving,
  onSave,
}) => {
  const [restaurantName, setRestaurantName] = useState(profile.restaurantName);
  const [address, setAddress] = useState(profile.address);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [currency, setCurrency] = useState(profile.currency || 'USD');
  const [openingHours, setOpeningHours] = useState(profile.openingHours || '10:00');
  const [closingHours, setClosingHours] = useState(profile.closingHours || '22:00');
  const [storeClosedReply, setStoreClosedReply] = useState(profile.storeClosedReply || '');
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setRestaurantName(profile.restaurantName);
    setAddress(profile.address);
    setPhoneNumber(profile.phoneNumber);
    setCurrency(profile.currency || 'USD');
    setOpeningHours(profile.openingHours || '10:00');
    setClosingHours(profile.closingHours || '22:00');
    setStoreClosedReply(profile.storeClosedReply || '');
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedBanner(false);
    await onSave({
      restaurantName: restaurantName.trim(),
      address: address.trim(),
      phoneNumber: phoneNumber.trim(),
      currency,
      openingHours,
      closingHours,
      storeClosedReply: storeClosedReply.trim(),
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
            General &amp; Operating Hours
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Updates sync with your restaurant profile and WhatsApp AI concierge context.
          </p>
        </div>
        {savedBanner && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={14} />
            Settings saved
          </span>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Restaurant Name
          </span>
          <input
            type="text"
            required
            value={restaurantName}
            onChange={(e) => setRestaurantName(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Phone Number
          </span>
          <input
            type="text"
            required
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Address
          </span>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Currency
          </span>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="USD">USD ($)</option>
            <option value="NPR">NPR (रू)</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <Clock size={12} />
              Opening Hours
            </span>
            <input
              type="time"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <Clock size={12} />
              Closing Hours
            </span>
            <input
              type="time"
              value={closingHours}
              onChange={(e) => setClosingHours(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </label>
        </div>

        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Automated &ldquo;Store Closed&rdquo; WhatsApp Reply Template
          </span>
          <textarea
            rows={3}
            value={storeClosedReply}
            onChange={(e) => setStoreClosedReply(e.target.value)}
            placeholder="Thanks for messaging us! Our kitchen is currently closed..."
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </label>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-600 disabled:opacity-60"
        >
          <Save size={14} />
          {saving ? 'Saving...' : 'Save General Settings'}
        </button>
      </div>
    </form>
  );
};
