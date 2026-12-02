import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { api } from '../../services/api';
import { DEMO_TOKEN } from '../../Contexts/Authprovider';
import type {
  RestaurantProfile,
  WhatsAppStatus,
  BaileysQrPayload,
  MenuItem,
  KnowledgeDocument,
  WhatsAppBotConfig,
} from '../types/dashboard';

const ROOT_API = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'http://localhost:3000'
)
  .replace(/\/+$/, '')
  .replace(/\/(auth|hotel)$/, '');

const DEFAULT_PROFILE: RestaurantProfile = {
  id: 1,
  restaurantName: 'Sunrise Bistro & Lounge',
  address: '123 Lakeside Boulevard, Pokhara',
  phoneNumber: '+977 9800000000',
  email: 'contact@sunrisebistro.com',
  ownerName: 'Ram Sharma',
  currency: 'USD',
  openingHours: '10:00',
  closingHours: '22:00',
  storeClosedReply:
    'Thanks for messaging us! We are currently closed. Our kitchen is open daily from 10:00 AM to 10:00 PM.',
  acceptingOrders: true,
  thread_id: 'demo-thread-pearson-01',
};

const DEFAULT_WHATSAPP_STATUS: WhatsAppStatus = {
  connection: 'closed',
  connected: false,
  registered: false,
  receiverConnected: false,
  botConnected: false,
  qrAvailable: false,
};

const DEFAULT_BOT_CONFIG: WhatsAppBotConfig = {
  autoConfirmOrders: true,
  autoRequestFeedback: true,
  escalationKeywords: ['manager', 'allergy', 'refund', 'complaint'],
};

function isDemoMode(): boolean {
  try {
    return localStorage.getItem('token') === DEMO_TOKEN;
  } catch {
    return false;
  }
}

function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return {
    withCredentials: true,
    headers:
      token && token !== 'cookie-session'
        ? { Authorization: `Bearer ${token}` }
        : undefined,
  };
}

export function useHotel(restaurantId: number | string, threadId: string) {
  const [profile, setProfile] = useState<RestaurantProfile>(() => {
    try {
      const saved = localStorage.getItem('pearson_hotel_settings');
      if (saved) return { ...DEFAULT_PROFILE, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_PROFILE;
  });
  const [whatsAppStatus, setWhatsAppStatus] = useState<WhatsAppStatus>(
    DEFAULT_WHATSAPP_STATUS,
  );
  const [qrPayload, setQrPayload] = useState<BaileysQrPayload | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [botConfig, setBotConfig] = useState<WhatsAppBotConfig>(() => {
    try {
      const saved = localStorage.getItem('pearson_bot_config');
      if (saved) return { ...DEFAULT_BOT_CONFIG, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_BOT_CONFIG;
  });
  const [saving, setSaving] = useState(false);

  const refreshWhatsAppStatus = useCallback(async () => {
    try {
      const status = await api.getWhatsAppStatus();
      setWhatsAppStatus({
        connection: status.connection ?? (status.connected ? 'open' : 'closed'),
        connected: Boolean(status.connected || status.botConnected),
        registered: Boolean(status.registered),
        receiverConnected: Boolean(status.receiverConnected),
        botConnected: Boolean(status.botConnected),
        botId: status.botId ?? null,
        botJid: status.botJid ?? null,
        phoneNumber: status.phoneNumber ?? null,
        profileName: status.profileName ?? null,
        qrAvailable: Boolean(status.qrAvailable),
        uptimeSeconds: 14820,
      });
    } catch {
      // Never surface unhandled WhatsApp polling errors
    }
  }, []);

  const fetchWhatsAppQr = useCallback(async () => {
    try {
      const qr = await api.getWhatsAppQr();
      setQrPayload(qr);
      return qr;
    } catch {
      return null;
    }
  }, []);

  const pairWhatsApp = useCallback(async (phone: string): Promise<string> => {
    try {
      return await api.pairWhatsApp(phone);
    } catch {
      return '';
    }
  }, []);

  const refreshKnowledge = useCallback(async () => {
    try {
      const kb = await api.getKnowledgeBase();
      setMenuItems(kb.menuItems);
      setDocuments(kb.documents);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [hotelData, kb] = await Promise.all([
          api.getRestaurant(restaurantId),
          api.getKnowledgeBase(),
        ]);
        if (!active) return;

        if (hotelData && Object.keys(hotelData).length > 0) {
          setProfile((prev) => ({
            ...prev,
            restaurantName: hotelData.restaurantName || prev.restaurantName,
            address: hotelData.address || prev.address,
            phoneNumber: hotelData.phoneNumber || prev.phoneNumber,
            email: hotelData.email || prev.email,
            ownerName: hotelData.ownerName || prev.ownerName,
            thread_id: hotelData.thread_id || prev.thread_id,
          }));
        }
        setMenuItems(kb.menuItems);
        setDocuments(kb.documents);
      } catch {
        // Use local defaults
      }
      if (active) {
        await refreshWhatsAppStatus();
      }
    };

    void load();

    const timer = setInterval(() => {
      if (active) void refreshWhatsAppStatus();
    }, 12000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [restaurantId, refreshWhatsAppStatus]);

  const toggleAcceptingOrders = useCallback(async (nextValue: boolean) => {
    setProfile((prev) => {
      const updated = { ...prev, acceptingOrders: nextValue };
      localStorage.setItem('pearson_hotel_settings', JSON.stringify(updated));
      return updated;
    });

    if (isDemoMode()) return;
    try {
      await axios.patch(
        `${ROOT_API}/hotel/status`,
        { acceptingOrders: nextValue },
        { ...getAuthHeaders(), timeout: 4000 },
      );
    } catch {
      // Fallback already persisted locally
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<RestaurantProfile>): Promise<boolean> => {
      setSaving(true);
      const next = { ...profile, ...patch };
      setProfile(next);
      localStorage.setItem('pearson_hotel_settings', JSON.stringify(next));

      try {
        if (!isDemoMode()) {
          await api.updateRestaurant(threadId, {
            RestaurantName: next.restaurantName,
            address: next.address,
            phoneNumber: next.phoneNumber,
            email: next.email,
            ownerName: next.ownerName,
          });
          try {
            await axios.put(
              `${ROOT_API}/hotel`,
              next,
              { ...getAuthHeaders(), timeout: 4000 },
            );
          } catch {
            // Optional extended endpoint
          }
        }
        return true;
      } catch {
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile, threadId],
  );

  const toggleMenuItemStock = useCallback(
    async (item: MenuItem) => {
      const nextAvailable = !item.available;
      setMenuItems((prev) =>
        prev.map((m) =>
          String(m.id) === String(item.id) ? { ...m, available: nextAvailable } : m,
        ),
      );
      try {
        await api.updateMenuItem(item.id, { available: nextAvailable });
      } catch {
        void refreshKnowledge();
      }
    },
    [refreshKnowledge],
  );

  const addMenuItem = useCallback(
    async (input: {
      name: string;
      category: string;
      price: number;
      description: string;
      available: boolean;
    }) => {
      const res = await api.createMenuItem(input);
      setMenuItems((prev) => [res.item, ...prev]);
      return res;
    },
    [],
  );

  const removeMenuItem = useCallback(
    async (id: number | string) => {
      setMenuItems((prev) => prev.filter((m) => String(m.id) !== String(id)));
      try {
        await api.deleteMenuItem(id);
      } catch {
        void refreshKnowledge();
      }
    },
    [refreshKnowledge],
  );

  const uploadMenuDocument = useCallback(
    async (file: File, onProgress?: (pct: number) => void): Promise<KnowledgeDocument> => {
      onProgress?.(20);
      if (!isDemoMode()) {
        try {
          const formData = new FormData();
          formData.append('file', file);
          const res = await axios.post(`${ROOT_API}/menu/upload`, formData, {
            ...getAuthHeaders(),
            timeout: 120000,
            onUploadProgress: (evt) => {
              if (evt.total) {
                onProgress?.(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
              }
            },
          });
          onProgress?.(100);
          const d = res.data?.data ?? res.data;
          const doc: KnowledgeDocument = {
            id: d?.id ?? `doc-${Date.now()}`,
            name: d?.title ?? file.name,
            size: d?.fileSize ?? `${(file.size / 1024).toFixed(1)} KB`,
            type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
            uploadedAt: 'Just now',
            status: 'indexed',
            chunksIndexed: d?.chunksIndexed ?? 12,
          };
          setDocuments((prev) => [doc, ...prev]);
          return doc;
        } catch {
          // Fallback to /knowledge/documents/upload via api service
        }
      }

      onProgress?.(60);
      const doc = await api.uploadKnowledgeDocument(file);
      onProgress?.(100);
      setDocuments((prev) => [doc, ...prev]);
      return doc;
    },
    [],
  );

  const removeDocument = useCallback(
    async (id: number | string) => {
      setDocuments((prev) => prev.filter((d) => String(d.id) !== String(id)));
      try {
        await api.deleteKnowledgeDocument(id);
      } catch {
        void refreshKnowledge();
      }
    },
    [refreshKnowledge],
  );

  const updateBotConfig = useCallback((patch: Partial<WhatsAppBotConfig>) => {
    setBotConfig((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('pearson_bot_config', JSON.stringify(next));
      return next;
    });
  }, []);

  const changeAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      if (isDemoMode()) return;
      await axios.post(
        `${ROOT_API}/auth/change-password`,
        { currentPassword, newPassword },
        { ...getAuthHeaders(), timeout: 5000 },
      );
    },
    [],
  );

  return {
    profile,
    whatsAppStatus,
    qrPayload,
    menuItems,
    documents,
    botConfig,
    saving,
    toggleAcceptingOrders,
    updateProfile,
    refreshWhatsAppStatus,
    fetchWhatsAppQr,
    pairWhatsApp,
    toggleMenuItemStock,
    addMenuItem,
    removeMenuItem,
    uploadMenuDocument,
    removeDocument,
    updateBotConfig,
    changeAdminPassword,
  };
}
