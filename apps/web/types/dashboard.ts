export type {
  BaileysQrPayload,
  BaileysStatusPayload,
  KnowledgeDocumentContract,
  MenuItemContract,
  OrderRealtimeSseEvent,
  OrderRecordContract,
  OrderStatus,
  OrderType,
  UserIntent,
  WhatsAppConnectionState,
} from './contracts';

import type {
  OrderStatus,
  OrderType,
  WhatsAppConnectionState,
} from './contracts';

export interface Order {
  id: number | string;
  orderCode?: string | null;
  botId?: string | null;
  customerJid?: string | null;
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

export interface Feedback {
  id: number | string;
  username: string;
  restaurantId: number;
  restaurantName: string;
  feedbackText: string;
  rating: number;
  category?: string;
  createdAt: string;
  reply?: string;
}

export interface RestaurantProfile {
  id: number;
  botId?: string | null;
  botJid?: string | null;
  restaurantName: string;
  address?: string;
  phoneNumber?: string;
  email?: string;
  username?: string;
  ownerName: string;
  ownerEmail?: string;
  ownerPhoneNumber?: string;
  policies?: string;
  thread_id?: string;
  createdAt?: string;
}

export interface WhatsAppStatus {
  connection?: WhatsAppConnectionState;
  connected?: boolean;
  registered?: boolean;
  receiverConnected: boolean;
  botConnected: boolean;
  botId?: string | null;
  botJid?: string | null;
  phoneNumber?: string | null;
  profileName?: string | null;
  qrAvailable?: boolean;
  setup?: {
    provisioned: boolean;
    newlyCreated: boolean;
    botId: string | null;
    username: string | null;
    restaurantName: string | null;
  };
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

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
}

export interface DashboardMetrics {
  totalRevenue: number;
  revenueChange: number;
  activeOrders: number;
  completedOrders: number;
  totalOrders: number;
  ordersChange: number;
  averageRating: number;
  totalReviews: number;
  positiveRatingRate: number;
  whatsAppActive: boolean;
}
