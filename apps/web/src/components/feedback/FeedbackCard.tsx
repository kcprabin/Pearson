import React, { useState } from 'react';
import { Star, MessageSquare, Send, Phone, CheckCircle2 } from 'lucide-react';
import type { FeedbackItem } from '../../types/dashboard';

interface FeedbackCardProps {
  item: FeedbackItem;
  onViewTranscript: (item: FeedbackItem) => void;
  onReplyViaWhatsApp: (
    feedbackId: number | string,
    phone: string,
    message: string,
  ) => Promise<void>;
}

export const FeedbackCard: React.FC<FeedbackCardProps> = ({
  item,
  onViewTranscript,
  onReplyViaWhatsApp,
}) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const isFlagged = item.rating <= 3;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await onReplyViaWhatsApp(
        item.id,
        item.customerPhone || item.username,
        replyText.trim(),
      );
      setReplyText('');
      setReplyOpen(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-2xs transition dark:bg-zinc-900 ${
        isFlagged
          ? 'border-rose-200 dark:border-rose-500/30'
          : 'border-zinc-200 dark:border-zinc-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isFlagged
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            <Star
              size={12}
              className={
                isFlagged
                  ? 'fill-rose-500 text-rose-500'
                  : 'fill-emerald-500 text-emerald-500'
              }
            />
            {item.rating}.0
          </span>

          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {item.username}
          </span>

          {item.customerPhone && (
            <span className="inline-flex items-center gap-1 font-['DM_Mono'] text-xs text-zinc-500 dark:text-zinc-400">
              <Phone size={11} />
              {item.customerPhone}
            </span>
          )}

          {item.orderId && (
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-['DM_Mono'] text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              #{item.orderId.replace(/^#/, '')}
            </span>
          )}
        </div>

        <span className="font-['DM_Mono'] text-[11px] text-zinc-400">
          {new Date(item.createdAt).toLocaleString()}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        &ldquo;{item.feedbackText}&rdquo;
      </p>

      {item.reply && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">WhatsApp Reply Sent: </span>
            {item.reply}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => onViewTranscript(item)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <MessageSquare size={13} />
          <span>View Transcript</span>
        </button>

        <button
          type="button"
          onClick={() => setReplyOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-400"
        >
          <Send size={13} />
          <span>Reply via WhatsApp</span>
        </button>
      </div>

      {replyOpen && (
        <form onSubmit={(e) => void handleSend(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder={`Send WhatsApp follow-up to ${item.username}…`}
            className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={sending || !replyText.trim()}
            className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
          >
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      )}
    </div>
  );
};
