import React from 'react';
import { Phone, Clock, ArrowRight, CheckCircle2, StickyNote } from 'lucide-react';
import type { Order, OrderStatus } from '../../types/dashboard';

interface OrderCardProps {
  order: Order;
  currency?: string;
  isUpdating: boolean;
  onAdvanceStatus: (orderId: number | string, nextStatus: OrderStatus) => void;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
  preparing:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-400',
  ready:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  completed:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  cancelled:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
};

const NEXT_ACTION: Partial<
  Record<OrderStatus, { label: string; next: OrderStatus; btnClass: string }>
> = {
  pending: {
    label: 'Accept Order',
    next: 'preparing',
    btnClass:
      'bg-amber-500 hover:bg-amber-600 text-white',
  },
  preparing: {
    label: 'Mark Ready',
    next: 'ready',
    btnClass:
      'bg-sky-500 hover:bg-sky-600 text-white',
  },
  ready: {
    label: 'Complete',
    next: 'completed',
    btnClass:
      'bg-emerald-500 hover:bg-emerald-600 text-white',
  },
};

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  currency = 'USD',
  isUpdating,
  onAdvanceStatus,
}) => {
  const symbol = currency === 'NPR' ? 'रू ' : currency === 'EUR' ? '€' : '$';
  const orderCode = order.orderCode || `ORD-${order.id}`;
  const displayCode = orderCode.startsWith('#') ? orderCode : `#${orderCode}`;
  const phone =
    order.customerPhone ||
    (order.customerJid ? order.customerJid.replace(/@.*/, '') : null);
  const action = NEXT_ACTION[order.orderStatus];

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-['DM_Mono'] text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {displayCode}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
              STATUS_BADGE[order.orderStatus]
            }`}
          >
            {order.orderStatus}
          </span>
          {order.orderType && (
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {order.orderType}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
          <Clock size={12} />
          <span>{formatRelativeTime(order.createdAt)}</span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          {order.username}
        </span>
        {phone && (
          <span className="inline-flex items-center gap-1 font-['DM_Mono'] text-xs text-zinc-500 dark:text-zinc-400">
            <Phone size={11} />
            {phone}
          </span>
        )}
      </div>

      <ul className="mt-3 space-y-1 border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
        {order.items.map((item, idx) => (
          <li
            key={`${order.id}-item-${idx}`}
            className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/70" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      {order.specialRequests && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <StickyNote size={13} className="mt-0.5 shrink-0" />
          <span>{order.specialRequests}</span>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
        <div>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Total
          </span>
          <p className="font-['DM_Mono'] text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {symbol}
            {Number(order.price).toFixed(2)}
          </p>
        </div>

        {action ? (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onAdvanceStatus(order.id, action.next)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition disabled:opacity-60 ${action.btnClass}`}
          >
            <span>{isUpdating ? 'Updating…' : action.label}</span>
            <ArrowRight size={13} />
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={14} />
            Fulfilled
          </span>
        )}
      </div>
    </div>
  );
};
