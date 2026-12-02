import React, { useEffect, useState, useCallback } from 'react';
import { Authcontext } from './Authcontext';
import axios from 'axios';
import type { user } from './Authcontext';

export const DEMO_TOKEN = 'demo-pearson-token-12345';

const DEMO_USER: user = {
  id: 1,
  restaurantId: 1,
  botId: '9779800000000',
  Username: 'sunrise_admin',
  name: 'Sunrise Bistro & Lounge',
  Name: 'Ram Sharma',
  role: 'hotelAdmin',
  token: DEMO_TOKEN,
  hotelId: 'demo-thread-pearson-01',
  Hotelid: 'demo-thread-pearson-01',
  threadId: 'demo-thread-pearson-01',
  isHotelOwner: true,
  isDemo: true,
  phoneNumber: '9800000000',
  address: '123 Lakeside Boulevard, Pokhara',
  email: 'contact@sunrisebistro.com',
  ownerEmail: 'ram@sunrisebistro.com',
  ownerPhoneNumber: '9811111111',
  policies:
    'Open daily 10:00 AM - 10:00 PM. Dine-in, takeaway, and delivery within 5 km.',
};

const AUTH_STORAGE_KEY = 'pearson_auth_user';

export const Authprovider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<user | null>(() => {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [hotelId, setHotelId] = useState<string | null>(() => {
    return localStorage.getItem('hotelId') || null;
  });

  const [authChecked, setAuthChecked] = useState(false);

  const isAuthenticated = !!user;

  const resolveHotelId = (data: user | null) => {
    return (
      data?.botId ||
      data?.hotelId ||
      data?.Hotelid ||
      (data?.restaurantId ? String(data.restaurantId) : null)
    );
  };

  const syncHotelId = useCallback((data: user | null) => {
    const nextHotelId = resolveHotelId(data);
    setHotelId(nextHotelId);

    if (nextHotelId) {
      localStorage.setItem('hotelId', nextHotelId);
    } else {
      localStorage.removeItem('hotelId');
    }

    if (data) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }, []);

  const mapRestaurantToUser = useCallback(
    (
      restaurant: {
        id: number;
        botId?: string | null;
        username?: string | null;
        ownerName?: string | null;
        restaurantName?: string | null;
        thread_id?: string | null;
        token?: string | null;
        phoneNumber?: string | null;
        ownerPhoneNumber?: string | null;
        address?: string | null;
        email?: string | null;
        ownerEmail?: string | null;
        policies?: string | null;
      },
      fallbackToken?: string,
    ): user => {
      const token =
        restaurant.token ||
        fallbackToken ||
        localStorage.getItem('token') ||
        'cookie-session';

      return {
        id: restaurant.id,
        restaurantId: restaurant.id,
        botId: restaurant.botId || String(restaurant.id),
        Username: restaurant.username || restaurant.ownerName || 'Admin',
        name: restaurant.restaurantName || 'Pearson Restaurant',
        Name: restaurant.ownerName || 'Admin',
        role: 'hotelAdmin',
        token,
        hotelId: restaurant.thread_id || String(restaurant.id),
        Hotelid: restaurant.thread_id || String(restaurant.id),
        threadId: restaurant.thread_id || String(restaurant.id),
        isHotelOwner: true,
        isDemo: false,
        phoneNumber: restaurant.phoneNumber ?? undefined,
        ownerPhoneNumber: restaurant.ownerPhoneNumber ?? undefined,
        address: restaurant.address ?? undefined,
        email: restaurant.email ?? undefined,
        ownerEmail: restaurant.ownerEmail ?? undefined,
        policies: restaurant.policies ?? undefined,
      };
    },
    [],
  );

  useEffect(() => {
    let active = true;

    const initAuth = async () => {
      if (user?.isDemo || user?.token === DEMO_TOKEN) {
        if (active) setAuthChecked(true);
        return;
      }

      const authBaseUrl =
        import.meta.env.VITE_AUTH_API_BASE_URL || 'http://localhost:3000/hotel';
      const token = localStorage.getItem('token');

      try {
        const res = await axios.get(`${authBaseUrl}/profile`, {
          withCredentials: true,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          timeout: 3000,
        });

        if (!active) return;
        const data = res.data?.data;
        if (data?.id) {
          const authenticatedUser = mapRestaurantToUser(data, token ?? undefined);
          setUser(authenticatedUser);
          syncHotelId(authenticatedUser);
        }
      } catch {
        // Unauthenticated or offline
      } finally {
        if (active) setAuthChecked(true);
      }
    };

    void initAuth();
    return () => {
      active = false;
    };
  }, [mapRestaurantToUser, syncHotelId, user?.isDemo, user?.token]);

  const login = async (form: { username: string; password: string }) => {
    const authBaseUrl =
      import.meta.env.VITE_AUTH_API_BASE_URL || 'http://localhost:3000/hotel';

    try {
      const res = await axios.post(`${authBaseUrl}/login`, form, {
        withCredentials: true,
        timeout: 5000,
      });

      const restaurant = res.data.data;
      const authenticatedUser = mapRestaurantToUser(restaurant, restaurant.token);

      setUser(authenticatedUser);
      if (authenticatedUser.token) {
        localStorage.setItem('token', authenticatedUser.token);
      }
      syncHotelId(authenticatedUser);
      setAuthChecked(true);
      return authenticatedUser;
    } catch (err) {
      if (
        form.username.toLowerCase() === 'demo' &&
        form.password.toLowerCase() === 'demo'
      ) {
        return loginAsDemo();
      }
      throw err;
    }
  };

  const loginAsDemo = () => {
    setUser(DEMO_USER);
    localStorage.setItem('token', DEMO_USER.token);
    syncHotelId(DEMO_USER);
    setAuthChecked(true);
    return DEMO_USER;
  };

  const logout = async () => {
    const authBaseUrl =
      import.meta.env.VITE_AUTH_API_BASE_URL || 'http://localhost:3000/hotel';
    try {
      await axios.post(
        `${authBaseUrl}/logout`,
        {},
        { withCredentials: true, timeout: 2000 },
      );
    } catch {
      // Continue cleanup regardless
    }

    setUser(null);
    setHotelId(null);
    localStorage.removeItem('hotelId');
    localStorage.removeItem('token');
    localStorage.removeItem(AUTH_STORAGE_KEY);
  };

  const updateUser = (partial: Partial<user>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...partial };
      syncHotelId(updated);
      return updated;
    });
  };

  const refreshUser = async () => {
    if (user?.isDemo || user?.token === DEMO_TOKEN) {
      return;
    }
    const authBaseUrl =
      import.meta.env.VITE_AUTH_API_BASE_URL || 'http://localhost:3000/hotel';
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get(`${authBaseUrl}/profile`, {
        withCredentials: true,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        timeout: 3000,
      });
      const data = res.data?.data;
      if (data?.id) {
        const refreshed = mapRestaurantToUser(data, token ?? undefined);
        setUser(refreshed);
        syncHotelId(refreshed);
      }
    } catch {
      // Keep cached user
    }
  };

  return (
    <Authcontext.Provider
      value={{
        user,
        hotelId,
        login,
        loginAsDemo,
        logout,
        isAuthenticated,
        authChecked,
        refreshUser,
        updateUser,
        isHotelOwner: user?.role === 'hotelAdmin',
      }}
    >
      {authChecked && children}
    </Authcontext.Provider>
  );
};
