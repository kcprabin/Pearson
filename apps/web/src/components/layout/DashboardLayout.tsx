import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import type { DashboardRouteKey, RealtimeStatus } from '../../types/dashboard';

interface DashboardLayoutProps {
  activeRoute: DashboardRouteKey;
  onNavigate: (route: DashboardRouteKey) => void;
  restaurantName: string;
  whatsAppConnected: boolean;
  realtimeStatus: RealtimeStatus;
  acceptingOrders: boolean;
  onToggleAcceptingOrders: (next: boolean) => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeRoute,
  onNavigate,
  restaurantName,
  whatsAppConnected,
  realtimeStatus,
  acceptingOrders,
  onToggleAcceptingOrders,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        restaurantName={restaurantName}
        whatsAppConnected={whatsAppConnected}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          activeRoute={activeRoute}
          realtimeStatus={realtimeStatus}
          acceptingOrders={acceptingOrders}
          onToggleAcceptingOrders={onToggleAcceptingOrders}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />

        <main className="flex-1 overflow-x-hidden p-4 sm:p-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
};
