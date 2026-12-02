import React from 'react';
import { Star } from 'lucide-react';

interface SentimentOverviewProps {
  averageRating: number;
  totalReviews: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
}

export const SentimentOverview: React.FC<SentimentOverviewProps> = ({
  averageRating,
  totalReviews,
  positivePct,
  neutralPct,
  negativePct,
}) => {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <Star size={26} className="fill-amber-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-['Space_Grotesk'] text-3xl font-bold text-zinc-900 dark:text-zinc-100">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-sm font-medium text-zinc-400">/ 5.0</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Based on {totalReviews} verified WhatsApp{' '}
              {totalReviews === 1 ? 'review' : 'reviews'}
            </p>
          </div>
        </div>

        <div className="w-full max-w-md space-y-2">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            {positivePct > 0 && (
              <div
                style={{ width: `${positivePct}%` }}
                className="bg-emerald-500 transition-all"
                title={`Positive: ${positivePct}%`}
              />
            )}
            {neutralPct > 0 && (
              <div
                style={{ width: `${neutralPct}%` }}
                className="bg-amber-500 transition-all"
                title={`Neutral: ${neutralPct}%`}
              />
            )}
            {negativePct > 0 && (
              <div
                style={{ width: `${negativePct}%` }}
                className="bg-rose-500 transition-all"
                title={`Needs Attention: ${negativePct}%`}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Positive ({positivePct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Neutral ({neutralPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Needs Attention ({negativePct}%)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
