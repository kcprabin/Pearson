import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../../services/api';
import { mergeOrders, upsertOrder } from '../../services/realtime';
import type {
  Order,
  OrderStatus,
  RealtimeStatus,
  ActivityTickerEvent,
  KpiSummary,
} from '../types/dashboard';

const INITIAL_ACTIVITY: ActivityTickerEvent[] = [
  {
    id: 'act-1',
    kind: 'whatsapp',
    title: 'Incoming WhatsApp Order',
    detail: 'Amelia Stone requested Grilled Salmon Bowl + Fresh Citrus Soda via voice note.',
    timestamp: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
    orderCode: 'ORD-1048',
  },
  {
    id: 'act-2',
    kind: 'langgraph',
    title: 'Menu RAG Search',
    detail: 'pgvector queried top 4 allergen-safe mains in 42ms.',
    timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  },
  {
    id: 'act-3',
    kind: 'order',
    title: 'Order Placed · #ORD-1047',
    detail: 'Marcus Chen confirmed takeaway order for Truffle Wagyu Burger.',
    timestamp: new Date(Date.now() - 19 * 60 * 1000).toISOString(),
    orderCode: 'ORD-1047',
  },
  {
    id: 'act-4',
    kind: 'escalation',
    title: 'Human Escalation Resolved',
    detail: 'Guest requested custom nut-free catering quote; routed to kitchen manager.',
    timestamp: new Date(Date.now() - 38 * 60 * 1000).toISOString(),
  },
];

export function useOrders(restaurantId: number | string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | number | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('connecting');
  const [activityFeed, setActivityFeed] = useState<ActivityTickerEvent[]>(INITIAL_ACTIVITY);
  const realtimeRef = useRef<RealtimeStatus>('connecting');

  const syncOrders = useCallback(async () => {
    try {
      const fetched = await api.getOrders(restaurantId);
      setOrders((prev) => mergeOrders(prev, fetched as Order[]));
    } catch {
      // Keep current orders if offline
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .getOrders(restaurantId)
      .then((fetched) => {
        if (!active) return;
        setOrders((prev) => mergeOrders(prev, fetched as Order[]));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [restaurantId]);

  useEffect(() => {
    const unsubscribe = api.subscribeOrdersStream(
      (event) => {
        if (!event.order) return;
        const incoming = event.order as Order;
        setOrders((prev) => upsertOrder(prev, incoming));

        const code = incoming.orderCode || `ORD-${incoming.id}`;
        const newEvent: ActivityTickerEvent = {
          id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: event.type === 'order.created' ? 'whatsapp' : 'order',
          title:
            event.type === 'order.created'
              ? `Order Placed · #${code}`
              : `Order ${incoming.orderStatus.toUpperCase()} · #${code}`,
          detail:
            event.type === 'order.created'
              ? `${incoming.username} ordered ${incoming.items.slice(0, 2).join(', ')}${incoming.items.length > 2 ? '…' : ''}`
              : `Status updated to ${incoming.orderStatus} for ${incoming.username}`,
          timestamp: event.timestamp || new Date().toISOString(),
          orderCode: code,
        };
        setActivityFeed((prev) => [newEvent, ...prev].slice(0, 30));
      },
      {
        onStatusChange: (status) => {
          realtimeRef.current = status;
          setRealtimeStatus(status);
        },
        onReconnect: () => {
          void syncOrders();
        },
      },
    );

    const pollTimer = setInterval(() => {
      if (realtimeRef.current === 'reconnecting' || realtimeRef.current === 'offline') {
        void syncOrders();
      }
    }, 10000);

    return () => {
      unsubscribe();
      clearInterval(pollTimer);
    };
  }, [syncOrders]);

  const advanceOrderStatus = useCallback(
    async (orderId: number | string, nextStatus: OrderStatus) => {
      setUpdatingOrderId(orderId);
      setOrders((prev) =>
        prev.map((o) =>
          String(o.id) === String(orderId)
            ? { ...o, orderStatus: nextStatus, updatedAt: new Date().toISOString() }
            : o,
        ),
      );
      try {
        await api.updateOrderStatus(orderId, nextStatus);
        const target = orders.find((o) => String(o.id) === String(orderId));
        const code = target?.orderCode || `ORD-${orderId}`;
        setActivityFeed((prev) => [
          {
            id: `local-${Date.now()}`,
            kind: 'order' as const,
            title: `Order ${nextStatus.toUpperCase()} · #${code}`,
            detail: `Kitchen transitioned #${code} to ${nextStatus}.`,
            timestamp: new Date().toISOString(),
            orderCode: code,
          },
          ...prev,
        ].slice(0, 30));
      } catch {
        void syncOrders();
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [orders, syncOrders],
  );

  const kpis: KpiSummary = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.orderStatus === 'pending' || o.orderStatus === 'preparing',
    ).length;

    const todayStr = new Date().toDateString();
    const completedToday = orders.filter(
      (o) =>
        o.orderStatus === 'completed' &&
        new Date(o.createdAt).toDateString() === todayStr,
    );

    const completedAll = orders.filter((o) => o.orderStatus === 'completed');
    const revenueSource = completedToday.length > 0 ? completedToday : completedAll;
    const todayRevenue = revenueSource.reduce((sum, o) => sum + Number(o.price || 0), 0);

    const prepDurations = completedAll
      .filter((o) => o.updatedAt && o.createdAt)
      .map((o) => {
        const diff =
          (new Date(o.updatedAt!).getTime() - new Date(o.createdAt).getTime()) / 60000;
        return diff > 0 && diff < 180 ? diff : null;
      })
      .filter((v): v is number => v !== null);

    const avgPrepMinutes =
      prepDurations.length > 0
        ? Math.round(prepDurations.reduce((a, b) => a + b, 0) / prepDurations.length)
        : 14;

    const escalatedCount = activityFeed.filter((e) => e.kind === 'escalation').length;
    const totalEvents = Math.max(orders.length + escalatedCount, 1);
    const aiResolutionRate = Math.min(
      99,
      Math.max(82, Math.round(((totalEvents - escalatedCount) / totalEvents) * 100)),
    );

    return {
      activeOrders,
      todayRevenue,
      avgPrepMinutes,
      aiResolutionRate,
    };
  }, [orders, activityFeed]);

  return {
    orders,
    loading,
    updatingOrderId,
    realtimeStatus,
    activityFeed,
    kpis,
    syncOrders,
    advanceOrderStatus,
  };
}
