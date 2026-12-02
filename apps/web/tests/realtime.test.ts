import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  mergeOrders,
  upsertOrder,
  type RealtimeConnectionStatus,
} from '../services/realtime';
import { api } from '../services/api';
import { DEMO_TOKEN } from '../Contexts/Authprovider';
import type { Order, OrderRealtimeSseEvent } from '../types/dashboard';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    orderCode: 'ORD-1001',
    username: 'Alice',
    restaurantId: 1,
    restaurantName: 'Pearson Bistro',
    items: ['Burger'],
    price: 15,
    orderStatus: 'pending',
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    ...overrides,
  };
}

class MockEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static instances: MockEventSource[] = [];

  readonly url: string;
  readonly withCredentials: boolean;
  readyState = MockEventSource.CONNECTING;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  private listeners = new Map<string, Set<(ev: MessageEvent) => void>>();

  constructor(url: string, init?: { withCredentials?: boolean }) {
    this.url = url;
    this.withCredentials = Boolean(init?.withCredentials);
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (ev: MessageEvent) => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: (ev: MessageEvent) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emitOpen(): void {
    this.readyState = MockEventSource.OPEN;
    this.onopen?.(new Event('open'));
  }

  emitError(closed = false): void {
    this.readyState = closed ? MockEventSource.CLOSED : MockEventSource.CONNECTING;
    this.onerror?.(new Event('error'));
  }

  emitNamedEvent(type: string, payload: unknown): void {
    const ev = { data: JSON.stringify(payload) } as MessageEvent;
    for (const listener of this.listeners.get(type) ?? []) {
      listener(ev);
    }
  }

  close = vi.fn(() => {
    this.readyState = MockEventSource.CLOSED;
  });
}

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('realtime order helpers', () => {
  it('upsertOrder inserts new orders sorted newest-first and updates by id or orderCode', () => {
    const older = makeOrder({
      id: 1,
      orderCode: 'ORD-1',
      createdAt: '2026-12-02T09:00:00.000Z',
    });
    const newer = makeOrder({
      id: 2,
      orderCode: 'ORD-2',
      createdAt: '2026-12-02T11:00:00.000Z',
    });

    let list = upsertOrder([older], newer);
    expect(list.map((o) => o.id)).toEqual([2, 1]);

    // Update matched by orderCode even if id differs or matches
    const updatedByCode = makeOrder({
      id: 2,
      orderCode: 'ORD-2',
      orderStatus: 'preparing',
      createdAt: '2026-12-02T11:00:00.000Z',
      updatedAt: '2026-12-02T11:05:00.000Z',
    });
    list = upsertOrder(list, updatedByCode);
    expect(list).toHaveLength(2);
    expect(list[0].orderStatus).toBe('preparing');
  });

  it('upsertOrder does not overwrite a newer SSE state with a stale snapshot', () => {
    const liveSseOrder = makeOrder({
      id: 10,
      orderCode: 'ORD-10',
      orderStatus: 'ready',
      updatedAt: '2026-12-02T12:05:00.000Z',
    });
    const staleFetchedOrder = makeOrder({
      id: 10,
      orderCode: 'ORD-10',
      orderStatus: 'pending',
      updatedAt: '2026-12-02T12:00:00.000Z',
    });

    const result = upsertOrder([liveSseOrder], staleFetchedOrder);
    expect(result).toHaveLength(1);
    expect(result[0].orderStatus).toBe('ready');
  });

  it('mergeOrders combines fetched orders with in-flight SSE orders without losing newer updates', () => {
    const inFlightSse = makeOrder({
      id: 20,
      orderCode: 'ORD-20',
      orderStatus: 'preparing',
      createdAt: '2026-12-02T12:10:00.000Z',
      updatedAt: '2026-12-02T12:11:00.000Z',
    });
    const missedOrder = makeOrder({
      id: 21,
      orderCode: 'ORD-21',
      orderStatus: 'pending',
      createdAt: '2026-12-02T12:15:00.000Z',
      updatedAt: '2026-12-02T12:15:00.000Z',
    });

    const merged = mergeOrders([inFlightSse], [
      makeOrder({
        id: 20,
        orderCode: 'ORD-20',
        orderStatus: 'pending',
        createdAt: '2026-12-02T12:10:00.000Z',
        updatedAt: '2026-12-02T12:10:00.000Z',
      }),
      missedOrder,
    ]);

    expect(merged.map((o) => o.id)).toEqual([21, 20]);
    expect(merged[1].orderStatus).toBe('preparing');
  });
});

describe('api.subscribeOrdersStream', () => {
  const originalEventSource = globalThis.EventSource;
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    MockEventSource.instances = [];
    vi.stubGlobal('localStorage', createStorageMock());
    vi.stubGlobal('EventSource', MockEventSource);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalEventSource) {
      globalThis.EventSource = originalEventSource;
    }
    if (originalLocalStorage) {
      globalThis.localStorage = originalLocalStorage;
    }
  });

  it('reports demo status and skips EventSource in demo mode', () => {
    localStorage.setItem('token', DEMO_TOKEN);
    const statuses: RealtimeConnectionStatus[] = [];

    const unsubscribe = api.subscribeOrdersStream(() => {}, {
      onStatusChange: (s) => statuses.push(s),
    });

    expect(statuses).toEqual(['demo']);
    expect(MockEventSource.instances).toHaveLength(0);
    unsubscribe();
  });

  it('streams order events, handles reconnects, and cleans up on unsubscribe', () => {
    localStorage.setItem('token', 'jwt-token-abc');
    const statuses: RealtimeConnectionStatus[] = [];
    const received: OrderRealtimeSseEvent[] = [];
    const onReconnect = vi.fn();

    const unsubscribe = api.subscribeOrdersStream(
      (event) => received.push(event),
      {
        onStatusChange: (s) => statuses.push(s),
        onReconnect,
      },
    );

    expect(MockEventSource.instances).toHaveLength(1);
    const source = MockEventSource.instances[0];
    expect(source.url).toContain('/orders/stream?token=jwt-token-abc');
    expect(source.withCredentials).toBe(true);
    expect(statuses).toEqual(['connecting']);

    source.emitOpen();
    expect(statuses).toEqual(['connecting', 'live']);
    expect(onReconnect).not.toHaveBeenCalled();

    const orderEvent: OrderRealtimeSseEvent = {
      type: 'order.created',
      botId: 'bot-1',
      restaurantId: 1,
      order: makeOrder({ id: 99, orderCode: 'ORD-99' }),
      timestamp: '2026-12-02T12:00:00.000Z',
    };
    source.emitNamedEvent('order.created', orderEvent);
    source.emitNamedEvent('heartbeat', {
      type: 'heartbeat',
      botId: 'bot-1',
      restaurantId: 1,
      timestamp: '2026-12-02T12:00:25.000Z',
    });

    expect(received).toHaveLength(1);
    expect(received[0].order?.orderCode).toBe('ORD-99');

    // Simulate disconnect + reconnect
    source.emitError(false);
    expect(statuses[statuses.length - 1]).toBe('reconnecting');

    source.emitOpen();
    expect(statuses[statuses.length - 1]).toBe('live');
    expect(onReconnect).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(source.close).toHaveBeenCalledTimes(1);
  });
});
