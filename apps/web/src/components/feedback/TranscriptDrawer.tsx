import React from 'react';
import { X, Bot, User } from 'lucide-react';
import type { FeedbackItem } from '../../types/dashboard';

interface TranscriptDrawerProps {
  item: FeedbackItem | null;
  onClose: () => void;
}

export const TranscriptDrawer: React.FC<TranscriptDrawerProps> = ({
  item,
  onClose,
}) => {
  if (!item) return null;

  const messages = item.transcript ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div>
            <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
              WhatsApp Transcript
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {item.username} · #{(item.orderId || 'ORD-1046').replace(/^#/, '')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transcript drawer"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
              No WhatsApp messages recorded for this order.
            </p>
          ) : (
            messages.map((m) => {
              const isCustomer = m.sender === 'customer';
              return (
                <div
                  key={m.id}
                  className={`flex gap-2.5 ${isCustomer ? 'justify-start' : 'justify-end'}`}
                >
                  {isCustomer && (
                    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      <User size={12} />
                    </span>
                  )}
                  <div
                    className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isCustomer
                        ? 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                        : 'bg-emerald-500/15 text-zinc-900 ring-1 ring-emerald-500/20 dark:text-zinc-100'
                    }`}
                  >
                    <p>{m.text}</p>
                    <span className="mt-1 block font-['DM_Mono'] text-[10px] text-zinc-400">
                      {m.timestamp}
                    </span>
                  </div>
                  {!isCustomer && (
                    <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                      <Bot size={12} />
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
