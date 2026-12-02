export const KAFKA_TOPICS = {
  ORDER_CREATED: 'order.created',
  ORDER_UPDATED: 'order.updated',
  BOT_REPLY_READY: 'bot.reply.ready',
  KNOWLEDGE_UPDATED: 'knowledge.updated',
  RESTAURANT_PROVISIONED: 'restaurant.provisioned',
  RESTAURANT_CREATED_LEGACY: 'restaurant-created',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export type UserIntent =
  | 'INQUIRY'
  | 'CREATE_ORDER'
  | 'ORDER_STATUS'
  | 'CANCEL_ORDER';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export const ALLOWED_ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'preparing',
  'ready',
  'completed',
  'cancelled',
] as const;

export type OrderType = 'dine-in' | 'takeaway' | 'delivery';

export type WhatsAppConnectionState = 'connecting' | 'open' | 'closed';

export interface BaileysStatusPayload {
  connection: WhatsAppConnectionState;
  connected: boolean;
  registered: boolean;
  pairingReady: boolean;
  botId: string | null;
  botJid: string | null;
  phoneNumber: string | null;
  profileName: string | null;
  qrAvailable: boolean;
  /** Compatibility mirrors for status consumers */
  receiver: {
    connection: WhatsAppConnectionState;
    pairingReady: boolean;
    registered: boolean;
  };
  bot: {
    connection: WhatsAppConnectionState;
    pairingReady: boolean;
    registered: boolean;
  };
}

export interface BaileysQrPayload {
  connection: WhatsAppConnectionState;
  connected: boolean;
  registered: boolean;
  botId: string | null;
  qr: string | null;
  qrDataUrl: string | null;
}

export interface IncomingWhatsAppMessagePayload {
  bot_id: string;
  senderJid: string;
  customerName?: string;
  message: string;
  thread_id: string;
  restaurant_id: number;
  restaurantName: string;
  timestamp?: string | number;
}

export interface AgentMessageResponsePayload {
  reply: string;
  message: string;
  intent: UserIntent;
  bot_id: string;
  senderJid: string;
  thread_id: string;
  order_code?: string | null;
}

export interface MenuItemPayload {
  id: number;
  restaurantId: number;
  botId: string;
  name: string;
  category: string;
  price: number;
  description: string;
  available: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItemKnowledgeInput {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  available: boolean;
}

export interface KnowledgeDocumentPayload {
  id: number;
  restaurantId: number;
  botId: string;
  title: string;
  docType: string;
  content?: string | null;
  fileSize?: string | null;
  status: string;
  chunksIndexed: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeUpdatedEvent {
  eventId: string;
  bot_id: string;
  restaurant_id: number;
  restaurant_name: string;
  policies: string;
  menu_items: MenuItemKnowledgeInput[];
  updated_at: string;
}

export interface OrderCreatedEvent {
  eventId: string;
  order_code: string;
  bot_id: string;
  restaurant_id: number;
  restaurant_name: string;
  sender_jid: string;
  username: string;
  items: string[];
  price: number;
  order_type: OrderType;
  special_requests?: string | null;
  order_status: OrderStatus;
  created_at: string;
}

export interface OrderUpdatedEvent {
  eventId: string;
  order_id?: number | null;
  order_code?: string | null;
  bot_id: string;
  restaurant_id: number;
  sender_jid?: string | null;
  order_status: OrderStatus;
  reason?: string | null;
  updated_at: string;
}

export type BotReplyType =
  | 'chat'
  | 'order_receipt'
  | 'order_status_update'
  | 'onboarding';

export interface BotReplyReadyEvent {
  eventId: string;
  bot_id: string;
  restaurant_id: number;
  sender_jid: string;
  message: string;
  message_type: BotReplyType;
  order_code?: string | null;
  created_at: string;
}

export interface RestaurantProvisionedEvent {
  eventId: string;
  bot_id: string;
  bot_jid: string;
  restaurant_id: number;
  restaurant_name: string;
  username: string;
  thread_id: string;
  created_at: string;
}

export interface OrderRecordPayload {
  id: number;
  orderCode?: string | null;
  botId?: string | null;
  customerJid?: string | null;
  username: string;
  restaurantId: number;
  restaurantName: string;
  items: string[];
  price: number;
  orderType: OrderType | string;
  specialRequests?: string | null;
  orderStatus: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRealtimeSseEvent {
  type: 'order.created' | 'order.updated' | 'heartbeat';
  botId: string;
  restaurantId: number;
  order?: OrderRecordPayload;
  timestamp: string;
}
