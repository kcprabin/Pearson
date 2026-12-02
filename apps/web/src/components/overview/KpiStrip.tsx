import React from 'react';
import { Flame, DollarSign, Clock, Bot } from 'lucide-react';
import type { KpiSummary } from '../../types/dashboard';

interface KpiStripProps {
  kpis: KpiSummary;
  currency?: string;
}

export const KpiStrip: React.FC<KpiStripProps> = ({ kpis, currency = 'USD' }) => {
  const symbol = currency === 'NPR' ? 'रू ' : currency === 'EUR' ? '€' : '$';

  const cards = [
    {
      label: 'Active Orders',
      value: String(kpis.activeOrders),
      sub: 'Pending & Preparing',
      icon: Flame,
      accent: 'text-amber-500 bg-amber-500/10',
    },
    {
      label: "Today's Revenue",
      value: `${symbol}${kpis.todayRevenue.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      sub: 'Completed orders today',
      icon: DollarSign,
      accent: 'text-emerald-500 bg-emerald-500/10',
    },
    {
      label: 'Avg. Prep Time',
      value: `${kpis.avgPrepMinutes} min`,
      sub: 'Order-to-ready avg',
      icon: Clock,
      accent: 'text-sky-500 bg-sky-500/10',
    },
    {
      label: 'AI Resolution Rate',
      value: `${kpis.aiResolutionRate}%`,
      sub: 'Bot-completed threads',
      icon: Bot,
      accent: 'text-violet-500 bg-violet-500/10',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {card.label}
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.accent}`}
              >
                <Icon size={16} />
              </span>
            </div>
            <p className="mt-3 font-['Space_Grotesk'] text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {card.sub}
            </p>
          </div>
        );
      })}
    </div>
  );
};
