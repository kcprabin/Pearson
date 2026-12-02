import type { Order } from '../types/dashboard';

export type RealtimeConnectionStatus =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'demo'
  | 'offline';

function getOrderTimestamp(order: Order): number {
  const updated = order.updatedAt ? Date.parse(order.updatedAt) : NaN;
  if (!Number.isNaN(updated)) return updated;
  const created = order.createdAt ? Date.parse(order.createdAt) : NaN;
  return Number.isNaN(created) ? 0 : created;
}

function getOrderCreatedTimestamp(order: Order): number {
  const created = order.createdAt ? Date.parse(order.createdAt) : NaN;
  return Number.isNaN(created) ? 0 : created;
}

export function isSameOrder(a: Order, b: Order): boolean {
  if (String(a.id) === String(b.id)) return true;
  if (a.orderCode && b.orderCode && a.orderCode === b.orderCode) return true;
  return false;
}

export function sortOrdersNewestFirst(orders: Order[]): Order[] {
  return [...orders].sort(
    (a, b) => getOrderCreatedTimestamp(b) - getOrderCreatedTimestamp(a),
  );
}

/**
 * Inserts or updates a single order in the list without duplicating entries
 * or regressing to an older snapshot.
 */
export function upsertOrder(prev: Order[], incoming: Order): Order[] {
  const idx = prev.findIndex((existing) => isSameOrder(existing, incoming));
  if (idx < 0) {
    return sortOrdersNewestFirst([incoming, ...prev]);
  }

  const existing = prev[idx];
  const existingTs = getOrderTimestamp(existing);
  const incomingTs = getOrderTimestamp(incoming);

  // Avoid overwriting a newer SSE/local state with a stale snapshot.
  const winner =
    incomingTs >= existingTs
      ? { ...existing, ...incoming }
      : { ...incoming, ...existing };

  const next = [...prev];
  next[idx] = winner;
  return sortOrdersNewestFirst(next);
}

/**
 * Merges a fetched order list into existing state so in-flight SSE updates
 * are preserved while new/updated orders from the API are incorporated.
 */
export function mergeOrders(existing: Order[], fetched: Order[]): Order[] {
  let merged = [...existing];
  for (const item of fetched) {
    merged = upsertOrder(merged, item);
  }
  return sortOrdersNewestFirst(merged);
}
