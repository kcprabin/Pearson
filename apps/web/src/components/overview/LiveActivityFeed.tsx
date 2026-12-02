import React from 'react';
import { MessageSquare, Cpu, ShoppingBag, AlertTriangle } from 'lucide-react';
import type { ActivityTickerEvent } from '../../types/dashboard';

interface LiveActivityFeedProps {
  events: ActivityTickerEvent[];
}

function formatTimeAgo(iso: string): string {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diff < 1) return 'now';
  if (diff < 60) return `${diff}m ago`;
  return `${Math.floor(diff / 60)}h ago`;
}

const KIND_STYLE: Record<
  ActivityTickerEvent['kind'],
  { icon: React.ComponentType<{ size?: number }>; badge: string }
> = {
  whatsapp: {
    icon: MessageSquare,
    badge: 'bg-emerald-500/10 text-emerald-500',
  },
  langgraph: {
    icon: Cpu,
    badge: 'bg-violet-500/10 text-violet-500',
  },
  order: {
    icon: ShoppingBag,
    badge: 'bg-sky-500/10 text-sky-500',
  },
  escalation: {
    icon: AlertTriangle,
    badge: 'bg-rose-500/10 text-rose-500',
  },
};

export const LiveActivityFeed: React.FC<LiveActivityFeedProps> = ({ events }) => {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <h2 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
            WhatsApp &amp; Kafka Activity
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            LangGraph tool calls &amp; live events
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
          Feed
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {events.map((evt) => {
          const style = KIND_STYLE[evt.kind];
          const Icon = style.icon;
          return (
            <div
              key={evt.id}
              className="flex gap-3 rounded-lg border border-zinc-100 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-zinc-950/50"
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.badge}`}
              >
                <Icon size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {evt.title}
                  </p>
                  <span className="shrink-0 font-['DM_Mono'] text-[10px] text-zinc-400">
                    {formatTimeAgo(evt.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {evt.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
