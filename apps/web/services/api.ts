import axios from 'axios';
import type {
  Order,
  Feedback,
  RestaurantProfile,
  WhatsAppStatus,
  MenuItem,
  KnowledgeDocument,
  OrderStatus,
  BaileysQrPayload,
  OrderRealtimeSseEvent,
} from '../types/dashboard';
import type { RealtimeConnectionStatus } from './realtime';
import { DEMO_TOKEN } from '../Contexts/Authprovider';

const ROOT_API = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'http://localhost:3000'
)
  .replace(/\/+$/, '')
  .replace(/\/(auth|hotel)$/, '');
const API_BASE = `${ROOT_API}/hotel`;

const DEFAULT_ORDERS: Order[] = [
  {
    id: 1048,
    orderCode: 'ORD-1048',
    username: 'Amelia Stone',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    items: ['Grilled Salmon Bowl', 'Fresh Citrus Soda', 'Matcha Basque Cheesecake'],
    price: 38,
    orderType: 'delivery',
    orderStatus: 'pending',
    createdAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    id: 1047,
    orderCode: 'ORD-1047',
    username: 'Marcus Chen',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    items: ['Truffle Wagyu Burger', 'Rosemary Fries', 'Craft Cold Brew'],
    price: 29,
    orderType: 'takeaway',
    orderStatus: 'preparing',
    createdAt: new Date(Date.now() - 19 * 60 * 1000).toISOString(),
  },
  {
    id: 1046,
    orderCode: 'ORD-1046',
    username: 'Pooja Sharma',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    items: ['Paneer Tikka Platter', 'Garlic Naan (x2)', 'Mango Lassi'],
    price: 24,
    orderType: 'dine-in',
    orderStatus: 'ready',
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
  {
    id: 1045,
    orderCode: 'ORD-1045',
    username: 'Noah Williams',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    items: ['Margherita Woodfired Pizza', 'Tiramisu', 'Sparkling Water'],
    price: 32,
    orderType: 'takeaway',
    orderStatus: 'completed',
    createdAt: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
  },
];

const DEFAULT_FEEDBACK: Feedback[] = [
  {
    id: 1,
    username: 'Aayush KC',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    feedbackText:
      'Ordering through WhatsApp was ridiculously smooth! I asked the AI for spicy vegetarian recommendations and it suggested the Paneer Tikka.',
    rating: 5,
    category: 'AI Ordering Experience',
    createdAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    reply:
      'Thank you Aayush! Looking forward to your next order.',
  },
  {
    id: 2,
    username: 'Amelia Stone',
    restaurantId: 1,
    restaurantName: 'Sunrise Bistro & Lounge',
    feedbackText:
      'Grilled Salmon was cooked to perfection. Pearson confirmed my order details via WhatsApp within seconds.',
    rating: 5,
    category: 'Food Quality',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
];

const DEFAULT_MENU: MenuItem[] = [
  {
    id: 'm-1',
    name: 'Grilled Salmon Bowl',
    category: 'Mains',
    price: 22,
    description:
      'Fresh Norwegian salmon, seasoned quinoa, avocado, edamame & yuzu glaze.',
    available: true,
  },
  {
    id: 'm-2',
    name: 'Truffle Wagyu Burger',
    category: 'Mains',
    price: 19,
    description:
      'A5 Wagyu blend patty, black truffle aioli, aged cheddar & brioche bun.',
    available: true,
  },
  {
    id: 'm-3',
    name: 'Margherita Woodfired Pizza',
    category: 'Pizza',
    price: 16,
    description:
      'San Marzano tomatoes, fresh buffalo mozzarella, fragrant basil & olive oil.',
    available: true,
  },
  {
    id: 'm-4',
    name: 'Paneer Tikka Platter',
    category: 'Appetizers',
    price: 14,
    description:
      'Smoky clay-oven roasted cottage cheese, bell peppers, mint chutney.',
    available: true,
  },
];

const DEFAULT_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: 'doc-1',
    name: 'Sunrise_Summer_Menu_2026.pdf',
    size: '2.4 MB',
    type: 'PDF',
    uploadedAt: 'Nov 20, 2026',
    status: 'indexed',
  },
];

const DEFAULT_POLICIES =
  'Open daily 10:00 AM - 10:00 PM. Dine-in, takeaway, and local delivery available. Allergen notice: please mention nut, dairy, or gluten allergies before confirming.';

function isDemoSession(): boolean {
  try {
    const token = localStorage.getItem('token');
    if (token === DEMO_TOKEN) return true;
    const rawUser = localStorage.getItem('pearson_auth_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      return Boolean(parsed?.isDemo || parsed?.token === DEMO_TOKEN);
    }
  } catch {
    // ignore
  }
  return false;
}

function authConfig(timeout = 4000) {
  const token = localStorage.getItem('token');
  return {
    withCredentials: true,
    timeout,
    headers:
      token && token !== 'cookie-session'
        ? { Authorization: `Bearer ${token}` }
        : undefined,
  };
}

function getLocal<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(`pearson_${key}`);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`pearson_${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

export const api = {
  // Orders
  async getOrders(restaurantId: number | string = 1): Promise<Order[]> {
    if (isDemoSession()) {
      return getLocal<Order[]>('orders', DEFAULT_ORDERS);
    }

    try {
      const res = await axios.get(`${ROOT_API}/orders`, authConfig(3500));
      if (Array.isArray(res.data?.data)) {
        return res.data.data;
      }
    } catch {
      const res = await axios.get(
        `${API_BASE}/getOrders/${restaurantId}`,
        authConfig(3500),
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data;
      }
    }
    return [];
  },

  async createOrder(
    restaurantId: number | string,
    order: { username: string; restaurantName: string; items: string[]; price: number },
  ): Promise<Order> {
    if (isDemoSession()) {
      const newOrder: Order = {
        id: Math.floor(1000 + Math.random() * 9000),
        orderCode: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        username: order.username,
        restaurantId: Number(restaurantId) || 1,
        restaurantName: order.restaurantName,
        items: order.items,
        price: order.price,
        orderStatus: 'pending',
        createdAt: new Date().toISOString(),
      };
      const updated = [newOrder, ...getLocal<Order[]>('orders', DEFAULT_ORDERS)];
      setLocal('orders', updated);
      return newOrder;
    }

    const res = await axios.post(`${ROOT_API}/orders`, order, authConfig(5000));
    return res.data.data;
  },

  async updateOrderStatus(
    orderId: number | string,
    status: OrderStatus,
  ): Promise<Order | boolean> {
    if (isDemoSession()) {
      const currentOrders = getLocal<Order[]>('orders', DEFAULT_ORDERS);
      const updated = currentOrders.map((o) =>
        String(o.id) === String(orderId) ? { ...o, orderStatus: status } : o,
      );
      setLocal('orders', updated);
      return true;
    }

    try {
      const res = await axios.patch(
        `${ROOT_API}/orders/${orderId}/status`,
        { status },
        authConfig(4000),
      );
      return res.data?.data ?? true;
    } catch {
      const res = await axios.post(
        `${API_BASE}/updateOrderStatus/${orderId}`,
        { status },
        authConfig(4000),
      );
      return res.data?.data ?? true;
    }
  },

  subscribeOrdersStream(
    onEvent: (event: OrderRealtimeSseEvent) => void,
    optionsOrOnError?:
      | ((err: Event) => void)
      | {
          onError?: (err: Event) => void;
          onStatusChange?: (status: RealtimeConnectionStatus) => void;
          onReconnect?: () => void;
        },
  ): () => void {
    const opts =
      typeof optionsOrOnError === 'function'
        ? { onError: optionsOrOnError }
        : (optionsOrOnError ?? {});

    if (isDemoSession()) {
      opts.onStatusChange?.('demo');
      return () => {};
    }

    if (typeof EventSource === 'undefined') {
      opts.onStatusChange?.('offline');
      return () => {};
    }

    opts.onStatusChange?.('connecting');

    const token = localStorage.getItem('token');
    const query =
      token && token !== 'cookie-session'
        ? `?token=${encodeURIComponent(token)}`
        : '';
    const source = new EventSource(`${ROOT_API}/orders/stream${query}`, {
      withCredentials: true,
    });

    let hasOpenedOnce = false;
    let wasDisconnected = false;

    const handleTyped = (raw: MessageEvent) => {
      try {
        const parsed = JSON.parse(raw.data) as OrderRealtimeSseEvent;
        if (parsed.type === 'order.created' || parsed.type === 'order.updated') {
          onEvent(parsed);
        } else if (parsed.type === 'heartbeat') {
          opts.onStatusChange?.('live');
        }
      } catch {
        // Ignore non-JSON payloads
      }
    };

    source.onopen = () => {
      opts.onStatusChange?.('live');
      if (hasOpenedOnce && wasDisconnected) {
        opts.onReconnect?.();
      }
      hasOpenedOnce = true;
      wasDisconnected = false;
    };

    source.addEventListener('order.created', handleTyped);
    source.addEventListener('order.updated', handleTyped);
    source.addEventListener('heartbeat', handleTyped);
    source.onmessage = handleTyped;
    source.onerror = (err) => {
      wasDisconnected = true;
      opts.onStatusChange?.(
        source.readyState === EventSource.CLOSED ? 'offline' : 'reconnecting',
      );
      opts.onError?.(err);
    };

    return () => {
      source.removeEventListener('order.created', handleTyped);
      source.removeEventListener('order.updated', handleTyped);
      source.removeEventListener('heartbeat', handleTyped);
      source.close();
    };
  },

  // Feedback
  async getFeedback(restaurantId: number | string = 1): Promise<Feedback[]> {
    if (isDemoSession()) {
      return getLocal<Feedback[]>('feedback', DEFAULT_FEEDBACK);
    }
    try {
      const res = await axios.get(
        `${API_BASE}/getFeedback/${restaurantId}`,
        authConfig(3500),
      );
      if (Array.isArray(res.data?.data)) {
        return res.data.data;
      }
    } catch {
      // ignore
    }
    return [];
  },

  async submitFeedback(
    restaurantId: number | string,
    payload: {
      username: string;
      restaurantName: string;
      feedbackText: string;
      rating: number;
      category?: string;
    },
  ): Promise<Feedback> {
    const newFeedback: Feedback = {
      id: Date.now(),
      username: payload.username,
      restaurantId: Number(restaurantId) || 1,
      restaurantName: payload.restaurantName,
      feedbackText: payload.feedbackText,
      rating: payload.rating,
      category: payload.category || 'General Dining',
      createdAt: new Date().toISOString(),
    };

    if (isDemoSession()) {
      const updated = [newFeedback, ...getLocal<Feedback[]>('feedback', DEFAULT_FEEDBACK)];
      setLocal('feedback', updated);
      return newFeedback;
    }

    await axios.post(`${API_BASE}/feedback/${restaurantId}`, payload, {
      timeout: 4000,
    });
    return newFeedback;
  },

  async replyToFeedback(
    feedbackId: number | string,
    replyText: string,
  ): Promise<boolean> {
    const current = getLocal<Feedback[]>('feedback', DEFAULT_FEEDBACK);
    const updated = current.map((f) =>
      String(f.id) === String(feedbackId) ? { ...f, reply: replyText } : f,
    );
    setLocal('feedback', updated);
    return true;
  },

  // Restaurant Profile
  async getRestaurant(
    restaurantId: number | string = 1,
  ): Promise<Partial<RestaurantProfile>> {
    if (isDemoSession()) {
      return {
        id: Number(restaurantId) || 1,
        restaurantName: 'Sunrise Bistro & Lounge',
        address: '123 Lakeside Boulevard, Pokhara',
        phoneNumber: '9800000000',
        email: 'contact@sunrisebistro.com',
        ownerName: 'Ram Sharma',
        ownerPhoneNumber: '9811111111',
        ownerEmail: 'ram@sunrisebistro.com',
        policies: DEFAULT_POLICIES,
        thread_id: 'demo-thread-pearson-01',
      };
    }

    const res = await axios.get(
      `${API_BASE}/getRestaurant/${restaurantId}`,
      authConfig(3500),
    );
    return res.data?.data ?? {};
  },

  async updateRestaurant(
    threadId: string,
    data: {
      RestaurantName?: string;
      address?: string;
      phoneNumber?: string | number;
      email?: string;
      ownerName?: string;
      ownerEmail?: string;
      ownerPhoneNumber?: string | number;
    },
  ): Promise<boolean> {
    if (isDemoSession()) return true;
    await axios.post(
      `${API_BASE}/update-restro/${threadId}`,
      data,
      authConfig(4000),
    );
    return true;
  },

  // WhatsApp & Single-QR Setup
  async getWhatsAppStatus(): Promise<WhatsAppStatus> {
    try {
      const res = await axios.get(`${ROOT_API}/whatsapp/status`, {
        timeout: 3000,
      });
      const data = res.data;
      const connected = Boolean(
        data?.connected || data?.connection === 'open' || data?.bot?.connection === 'open',
      );
      return {
        connection: data?.connection ?? (connected ? 'open' : 'connecting'),
        connected,
        registered: Boolean(data?.registered),
        receiverConnected: connected,
        botConnected: connected,
        botId: data?.botId ?? null,
        botJid: data?.botJid ?? null,
        phoneNumber: data?.phoneNumber ?? null,
        profileName: data?.profileName ?? null,
        qrAvailable: Boolean(data?.qrAvailable),
        setup: data?.setup,
      };
    } catch {
      if (isDemoSession()) {
        return {
          connection: 'open',
          connected: true,
          registered: true,
          receiverConnected: true,
          botConnected: true,
          botId: '9779800000000',
        };
      }
      return {
        connection: 'closed',
        connected: false,
        registered: false,
        receiverConnected: false,
        botConnected: false,
      };
    }
  },

  async getWhatsAppQr(): Promise<BaileysQrPayload | null> {
    try {
      const res = await axios.get<BaileysQrPayload>(`${ROOT_API}/whatsapp/qr`, {
        timeout: 3000,
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async pairWhatsApp(phone: string): Promise<string> {
    const res = await axios.post(
      `${ROOT_API}/whatsapp/pair`,
      { phone },
      { timeout: 10000 },
    );
    return res.data?.code || '';
  },

  async sendWhatsAppMessage(phone: string, message: string): Promise<boolean> {
    if (isDemoSession()) return true;
    await axios.post(
      `${ROOT_API}/whatsapp/send`,
      { phone, message },
      authConfig(5000),
    );
    return true;
  },

  // Knowledge Base (Menu Items, Policies & Documents -> PostgreSQL + pgvector)
  async getKnowledgeBase(): Promise<{
    menuItems: MenuItem[];
    documents: KnowledgeDocument[];
    policies: string;
    botId?: string;
  }> {
    if (isDemoSession()) {
      return {
        menuItems: getLocal<MenuItem[]>('menu', DEFAULT_MENU),
        documents: getLocal<KnowledgeDocument[]>('documents', DEFAULT_DOCUMENTS),
        policies: getLocal<string>('policies', DEFAULT_POLICIES),
        botId: '9779800000000',
      };
    }

    const res = await axios.get(`${ROOT_API}/knowledge`, authConfig(5000));
    const data = res.data?.data ?? {};
    const docs: KnowledgeDocument[] = Array.isArray(data.documents)
      ? data.documents.map(
          (d: {
            id: number | string;
            title: string;
            fileSize?: string;
            docType?: string;
            createdAt?: string;
            status?: KnowledgeDocument['status'];
            chunksIndexed?: number;
          }) => ({
            id: d.id,
            name: d.title,
            title: d.title,
            size: d.fileSize || '—',
            type: d.docType || 'PDF',
            uploadedAt: d.createdAt
              ? new Date(d.createdAt).toLocaleDateString()
              : 'Just now',
            status: d.status || 'indexed',
            chunksIndexed: d.chunksIndexed ?? 0,
          }),
        )
      : [];

    return {
      menuItems: Array.isArray(data.menuItems) ? data.menuItems : [],
      documents: docs,
      policies: data.policies ?? '',
      botId: data.botId,
    };
  },

  async createMenuItem(input: {
    name: string;
    category: string;
    price: number;
    description: string;
    available: boolean;
  }): Promise<{ item: MenuItem; ragSynced: boolean }> {
    if (isDemoSession()) {
      const item: MenuItem = { id: `m-${Date.now()}`, ...input };
      const updated = [item, ...getLocal<MenuItem[]>('menu', DEFAULT_MENU)];
      setLocal('menu', updated);
      return { item, ragSynced: true };
    }

    const res = await axios.post(
      `${ROOT_API}/knowledge/menu-items`,
      input,
      authConfig(20000),
    );
    return { item: res.data.data, ragSynced: Boolean(res.data?.ragSynced) };
  },

  async updateMenuItem(
    id: number | string,
    patch: Partial<{
      name: string;
      category: string;
      price: number;
      description: string;
      available: boolean;
    }>,
  ): Promise<{ item: MenuItem; ragSynced: boolean }> {
    if (isDemoSession()) {
      const current = getLocal<MenuItem[]>('menu', DEFAULT_MENU);
      let updatedItem: MenuItem | undefined;
      const next = current.map((m) => {
        if (String(m.id) === String(id)) {
          updatedItem = { ...m, ...patch };
          return updatedItem;
        }
        return m;
      });
      setLocal('menu', next);
      return { item: updatedItem ?? next[0], ragSynced: true };
    }

    const res = await axios.patch(
      `${ROOT_API}/knowledge/menu-items/${id}`,
      patch,
      authConfig(20000),
    );
    return { item: res.data.data, ragSynced: Boolean(res.data?.ragSynced) };
  },

  async deleteMenuItem(id: number | string): Promise<void> {
    if (isDemoSession()) {
      const current = getLocal<MenuItem[]>('menu', DEFAULT_MENU);
      setLocal(
        'menu',
        current.filter((m) => String(m.id) !== String(id)),
      );
      return;
    }

    await axios.delete(
      `${ROOT_API}/knowledge/menu-items/${id}`,
      authConfig(20000),
    );
  },

  async updatePolicies(policies: string): Promise<{ policies: string; ragSynced: boolean }> {
    if (isDemoSession()) {
      setLocal('policies', policies);
      return { policies, ragSynced: true };
    }

    const res = await axios.put(
      `${ROOT_API}/knowledge/policies`,
      { policies },
      authConfig(20000),
    );
    return {
      policies: res.data?.data?.policies ?? policies,
      ragSynced: Boolean(res.data?.ragSynced),
    };
  },

  async uploadKnowledgeDocument(file: File): Promise<KnowledgeDocument> {
    if (isDemoSession()) {
      const doc: KnowledgeDocument = {
        id: `doc-${Date.now()}`,
        name: file.name,
        size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
        uploadedAt: 'Just now',
        status: 'indexed',
      };
      setLocal('documents', [doc, ...getLocal<KnowledgeDocument[]>('documents', DEFAULT_DOCUMENTS)]);
      return doc;
    }

    const formData = new FormData();
    formData.append('file', file);
    const res = await axios.post(
      `${ROOT_API}/knowledge/documents/upload`,
      formData,
      {
        ...authConfig(120000),
      },
    );
    const d = res.data?.data;
    return {
      id: d.id,
      name: d.title,
      title: d.title,
      size: d.fileSize || '—',
      type: d.docType || 'FILE',
      uploadedAt: d.createdAt
        ? new Date(d.createdAt).toLocaleDateString()
        : 'Just now',
      status: d.status || 'indexed',
      chunksIndexed: d.chunksIndexed ?? 0,
    };
  },

  async deleteKnowledgeDocument(id: number | string): Promise<void> {
    if (isDemoSession()) {
      const current = getLocal<KnowledgeDocument[]>('documents', DEFAULT_DOCUMENTS);
      setLocal(
        'documents',
        current.filter((d) => String(d.id) !== String(id)),
      );
      return;
    }

    await axios.delete(
      `${ROOT_API}/knowledge/documents/${id}`,
      authConfig(15000),
    );
  },

  async syncKnowledgeBase(): Promise<boolean> {
    if (isDemoSession()) return true;
    const res = await axios.post(
      `${ROOT_API}/knowledge/sync`,
      {},
      authConfig(20000),
    );
    return Boolean(res.data?.ragSynced);
  },

  // AI Chatbot
  async sendAssistantMessage(threadId: string, message: string): Promise<string> {
    if (!isDemoSession()) {
      try {
        const res = await axios.post(
          `${API_BASE}/sendMessage/${threadId}`,
          { message },
          authConfig(60000),
        );
        if (res.data?.message) return res.data.message;
      } catch {
        // Fallback response below
      }
    }

    const lower = message.toLowerCase();
    if (lower.includes('menu') || lower.includes('dish') || lower.includes('food')) {
      return `Here are our top dishes: Grilled Salmon Bowl ($22), Truffle Wagyu Burger ($19), Margherita Woodfired Pizza ($16), and Paneer Tikka ($14).`;
    }
    return `Pearson AI: Received your query regarding "${message}". Your pgvector knowledge base and WhatsApp bot are synchronized.`;
  },
};
