export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type OrderType = 'dine-in' | 'takeaway' | 'delivery';

export type WhatsAppConnectionState = 'connecting' | 'open' | 'closed';

export type RealtimeStatus =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'offline'
  | 'demo';

export type DashboardRouteKey =
  | 'overview'
  | 'copilot'
  | 'feedback'
  | 'settings';

export type SettingsSubTab =
  | 'general'
  | 'menu-rag'
  | 'whatsapp-bot'
  | 'security';

export interface OrderItemDetail {
  name: string;
  quantity: number;
  notes?: string;
}

export interface Order {
  id: number | string;
  orderCode?: string | null;
  botId?: string | null;
  customerJid?: string | null;
  customerPhone?: string | null;
  username: string;
  restaurantId: number;
  restaurantName: string;
  items: string[];
  price: number;
  orderType?: OrderType | string;
  specialRequests?: string | null;
  orderStatus: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderRealtimeEvent {
  type: 'order.created' | 'order.updated' | 'heartbeat';
  botId: string;
  restaurantId: number;
  order?: Order;
  timestamp: string;
}

export interface ActivityTickerEvent {
  id: string;
  kind: 'whatsapp' | 'langgraph' | 'order' | 'escalation';
  title: string;
  detail: string;
  timestamp: string;
  orderCode?: string;
}

export interface RestaurantProfile {
  id: number;
  botId?: string | null;
  botJid?: string | null;
  restaurantName: string;
  address: string;
  phoneNumber: string;
  email?: string;
  username?: string;
  ownerName: string;
  ownerEmail?: string;
  ownerPhoneNumber?: string;
  currency: string;
  openingHours: string;
  closingHours: string;
  storeClosedReply: string;
  acceptingOrders: boolean;
  policies?: string;
  thread_id?: string;
  createdAt?: string;
}

export interface WhatsAppBotConfig {
  autoConfirmOrders: boolean;
  autoRequestFeedback: boolean;
  escalationKeywords: string[];
}

export interface WhatsAppStatus {
  connection: WhatsAppConnectionState;
  connected: boolean;
  registered: boolean;
  receiverConnected: boolean;
  botConnected: boolean;
  botId?: string | null;
  botJid?: string | null;
  phoneNumber?: string | null;
  profileName?: string | null;
  qrAvailable: boolean;
  uptimeSeconds?: number;
}

export interface BaileysQrPayload {
  connection: WhatsAppConnectionState;
  connected: boolean;
  registered: boolean;
  botId: string | null;
  qr: string | null;
  qrDataUrl: string | null;
}

export interface MenuItem {
  id: number | string;
  restaurantId?: number;
  botId?: string;
  name: string;
  category: string;
  price: number;
  description: string;
  available: boolean;
}

export interface KnowledgeDocument {
  id: number | string;
  name: string;
  title?: string;
  size: string;
  type: string;
  uploadedAt: string;
  status: 'indexed' | 'indexing' | 'pending' | 'failed';
  chunksIndexed?: number;
}

export interface AdminChatMessage {
  id: string;
  role: 'admin' | 'assistant';
  content: string;
  timestamp: string;
  toolsUsed?: string[];
}

export interface AdminChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: AdminChatMessage[];
}

export interface TranscriptMessage {
  id: string;
  sender: 'customer' | 'bot' | 'staff';
  text: string;
  timestamp: string;
}

export interface FeedbackItem {
  id: number | string;
  orderId?: string | null;
  customerPhone?: string | null;
  username: string;
  restaurantId: number;
  restaurantName: string;
  feedbackText: string;
  rating: number;
  category?: string;
  createdAt: string;
  reply?: string;
  transcript?: TranscriptMessage[];
}

export interface KpiSummary {
  activeOrders: number;
  todayRevenue: number;
  avgPrepMinutes: number;
  aiResolutionRate: number;
}
