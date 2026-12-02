import React from 'react';
import { Database, Layers, MessageSquareText, X } from 'lucide-react';

interface ContextPanelProps {
  open: boolean;
  onClose: () => void;
}

const TOOLS = [
  {
    name: 'Orders DB',
    desc: 'Live PostgreSQL queries on order statuses, prep times, and daily revenue.',
    icon: Database,
    status: 'Connected',
  },
  {
    name: 'pgvector Menu Store',
    desc: 'Semantic retrieval over menu dishes, allergens, and uploaded PDF/CSV docs.',
    icon: Layers,
    status: 'Synced',
  },
  {
    name: 'Customer Feedback Logs',
    desc: 'Post-delivery ratings, sentiment scores, and WhatsApp transcripts.',
    icon: MessageSquareText,
    status: 'Indexed',
  },
];

export const ContextPanel: React.FC<ContextPanelProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/60 xl:w-[260px] xl:border-l xl:border-t-0">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div>
          <h3 className="font-['Space_Grotesk'] text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Active Copilot Tools
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            LangGraph RAG &amp; DB bindings
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close context drawer"
          className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X size={15} />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.name}
              className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/10 text-violet-500">
                    <Icon size={13} />
                  </span>
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {tool.name}
                  </span>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  {tool.status}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {tool.desc}
              </p>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
