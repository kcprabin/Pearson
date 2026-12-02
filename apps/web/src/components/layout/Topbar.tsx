import React from 'react';
import { Menu, Radio } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import type { DashboardRouteKey, RealtimeStatus } from '../../types/dashboard';

interface TopbarProps {
  activeRoute: DashboardRouteKey;
  realtimeStatus: RealtimeStatus;
  acceptingOrders: boolean;
  onToggleAcceptingOrders: (next: boolean) => void;
  onOpenMobileMenu: () => void;
}

const PAGE_TITLES: Record<DashboardRouteKey, string> = {
  overview: 'Overview',
  copilot: 'Admin AI Copilot',
  feedback: 'Customer Feedback',
  settings: 'Restaurant Settings',
};

export const Topbar: React.FC<TopbarProps> = ({
  activeRoute,
  realtimeStatus,
  acceptingOrders,
  onToggleAcceptingOrders,
  onOpenMobileMenu,
}) => {
  const isLive = realtimeStatus === 'live';
  const isDemo = realtimeStatus === 'demo';

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white/90 px-4 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/90 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
        >
          <Menu size={18} />
        </button>
        <h1 className="font-['Space_Grotesk'] text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-lg">
          {PAGE_TITLES[activeRoute]}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        {/* Live Kafka Stream Status Badge */}
        <div
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex ${
            isLive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
              : isDemo
                ? 'border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400'
          }`}
        >
          <Radio
            size={12}
            className={
              isLive
                ? 'animate-pulse text-emerald-500'
                : isDemo
                  ? 'text-zinc-400'
                  : 'animate-pulse text-amber-500'
            }
          />
          <span>
            {isLive
              ? 'Kafka Stream: Live'
              : isDemo
                ? 'Kafka Stream: Demo'
                : realtimeStatus === 'reconnecting'
                  ? 'Kafka Stream: Reconnecting'
                  : 'Kafka Stream: Syncing'}
          </span>
        </div>

        {/* Global Accepting Orders Toggle */}
        <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 dark:border-zinc-800 dark:bg-zinc-950">
          <span className="hidden text-xs font-medium text-zinc-700 dark:text-zinc-300 md:inline">
            Accepting Orders
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={acceptingOrders}
            aria-label="Toggle accepting orders"
            onClick={() => onToggleAcceptingOrders(!acceptingOrders)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              acceptingOrders
                ? 'bg-emerald-500'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                acceptingOrders ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <ThemeToggle />
      </div>
    </header>
  );
};
