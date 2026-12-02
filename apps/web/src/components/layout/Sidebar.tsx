import React from 'react';
import {
  LayoutDashboard,
  Sparkles,
  MessageSquareHeart,
  Settings,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../../Contexts/Authcontext';
import type { DashboardRouteKey } from '../../types/dashboard';

interface SidebarProps {
  activeRoute: DashboardRouteKey;
  onNavigate: (route: DashboardRouteKey) => void;
  restaurantName: string;
  whatsAppConnected: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  key: DashboardRouteKey;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'copilot', label: 'Admin AI Copilot', icon: Sparkles },
  { key: 'feedback', label: 'Customer Feedback', icon: MessageSquareHeart },
  { key: 'settings', label: 'Restaurant Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  restaurantName,
  whatsAppConnected,
  mobileOpen,
  onCloseMobile,
}) => {
  const auth = useAuth();
  const adminLabel =
    auth?.user?.ownerEmail ||
    auth?.user?.email ||
    auth?.user?.Username ||
    auth?.user?.Name ||
    'admin@pearson.ai';

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-30 bg-zinc-950/50 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[240px] flex-col border-r border-zinc-200 bg-white transition-transform duration-200 dark:border-zinc-800 dark:bg-zinc-900 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-['Space_Grotesk'] text-base font-bold text-white shadow-xs">
                P
              </div>
              <span className="font-['Space_Grotesk'] text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                Pearson
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 lg:hidden"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {restaurantName}
            </p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset bg-white dark:bg-zinc-900 ring-zinc-200 dark:ring-zinc-800">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  whatsAppConnected ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span
                className={
                  whatsAppConnected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }
              >
                {whatsAppConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const isActive = activeRoute === key;
            const isCopilot = key === 'copilot';
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onNavigate(key);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                  isActive
                    ? isCopilot
                      ? 'bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400'
                      : 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                }`}
              >
                <Icon
                  size={17}
                  className={
                    isActive
                      ? isCopilot
                        ? 'text-violet-500'
                        : 'text-emerald-500'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-2 dark:bg-zinc-950/60">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                {adminLabel}
              </p>
              <span className="mt-0.5 inline-block rounded bg-emerald-500/15 px-1.5 py-0.5 font-['DM_Mono'] text-[10px] font-semibold tracking-wider text-emerald-600 dark:text-emerald-400">
                ADMIN
              </span>
            </div>
            <button
              type="button"
              onClick={() => void auth?.logout()}
              title="Logout"
              aria-label="Logout"
              className="rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-200/70 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-rose-400"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
