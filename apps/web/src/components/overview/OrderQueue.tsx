import React, { useMemo, useState } from 'react';
import { Inbox } from 'lucide-react';
import { OrderCard } from './OrderCard';
import type { Order, OrderStatus } from '../../types/dashboard';

interface OrderQueueProps {
  orders: Order[];
  loading: boolean;
  currency?: string;
  updatingOrderId: number | string | null;
  onAdvanceStatus: (orderId: number | string, nextStatus: OrderStatus) => void;
}

type FilterKey = 'all' | 'pending' | 'preparing' | 'ready' | 'completed';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Completed' },
];

export const OrderQueue: React.FC<OrderQueueProps> = ({
  orders,
  loading,
  currency,
  updatingOrderId,
  onAdvanceStatus,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      all: orders.length,
      pending: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
    };
    for (const o of orders) {
      if (o.orderStatus in map) {
        map[o.orderStatus as Exclude<FilterKey, 'all'>] += 1;
      }
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return orders;
    return orders.filter((o) => o.orderStatus === filter);
  }, [orders, filter]);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Live Order Fulfillment Queue
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Real-time WhatsApp &amp; staff orders
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-emerald-500 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  {counts[f.key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {loading && orders.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800/70"
              />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-12 text-center dark:border-zinc-800">
            <Inbox size={28} className="text-zinc-400 dark:text-zinc-500" />
            <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No {filter === 'all' ? '' : filter} orders right now
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              New WhatsApp orders will stream in automatically.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => (
            <OrderCard
              key={String(order.id)}
              order={order}
              currency={currency}
              isUpdating={String(updatingOrderId) === String(order.id)}
              onAdvanceStatus={onAdvanceStatus}
            />
          ))
        )}
      </div>
    </section>
  );
};
