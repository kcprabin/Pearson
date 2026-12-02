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
  receiver?: {
    connection: WhatsAppConnectionState;
    pairingReady: boolean;
    registered: boolean;
  };
  bot?: {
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

export interface OrderRecordContract {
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

export interface OrderRealtimeSseEvent {
  type: 'order.created' | 'order.updated' | 'heartbeat';
  botId: string;
  restaurantId: number;
  order?: OrderRecordContract;
  timestamp: string;
}

export interface MenuItemContract {
  id: number | string;
  restaurantId?: number;
  botId?: string;
  name: string;
  category: string;
  price: number;
  description: string;
  available: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface KnowledgeDocumentContract {
  id: number | string;
  restaurantId?: number;
  botId?: string;
  title?: string;
  name: string;
  docType?: string;
  size: string;
  type: string;
  uploadedAt: string;
  status: 'indexed' | 'indexing' | 'pending' | 'failed';
  chunksIndexed?: number;
}
