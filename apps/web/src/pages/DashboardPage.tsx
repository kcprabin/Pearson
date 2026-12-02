import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../Contexts/Authcontext';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { KpiStrip } from '../components/overview/KpiStrip';
import { OrderQueue } from '../components/overview/OrderQueue';
import { LiveActivityFeed } from '../components/overview/LiveActivityFeed';
import { AdminChat } from '../components/copilot/AdminChat';
import { SentimentOverview } from '../components/feedback/SentimentOverview';
import { FeedbackCard } from '../components/feedback/FeedbackCard';
import { TranscriptDrawer } from '../components/feedback/TranscriptDrawer';
import { GeneralSettingsTab } from '../components/settings/GeneralSettingsTab';
import { MenuRagTab } from '../components/settings/MenuRagTab';
import { WhatsAppConfigTab } from '../components/settings/WhatsAppConfigTab';
import { SecurityTab } from '../components/settings/SecurityTab';
import { useHotel } from '../hooks/useHotel';
import { useOrders } from '../hooks/useOrders';
import { useAdminChat } from '../hooks/useAdminChat';
import { useFeedback } from '../hooks/useFeedback';
import type {
  DashboardRouteKey,
  FeedbackItem,
  SettingsSubTab,
} from '../types/dashboard';

type FeedbackFilter = 'all' | 'attention' | 'highlights';

const ROUTE_PATHS: Record<DashboardRouteKey, string> = {
  overview: '/dashboard',
  copilot: '/dashboard/copilot',
  feedback: '/dashboard/feedback',
  settings: '/dashboard/settings',
};

function resolveRouteKey(pathname: string): DashboardRouteKey {
  if (pathname.startsWith('/dashboard/copilot')) return 'copilot';
  if (pathname.startsWith('/dashboard/feedback')) return 'feedback';
  if (pathname.startsWith('/dashboard/settings')) return 'settings';
  return 'overview';
}

const SETTINGS_TABS: { key: SettingsSubTab; label: string }[] = [
  { key: 'general', label: 'General & Hours' },
  { key: 'menu-rag', label: 'Menu & RAG Knowledge Base' },
  { key: 'whatsapp-bot', label: 'WhatsApp & Bot Config' },
  { key: 'security', label: 'Admin Security' },
];

export const DashboardPage: React.FC = () => {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const restaurantId = auth?.user?.restaurantId || auth?.user?.id || 1;
  const threadId =
    auth?.user?.threadId || auth?.user?.hotelId || 'demo-thread-pearson-01';

  const activeRoute = resolveRouteKey(location.pathname);

  const hotel = useHotel(restaurantId, threadId);
  const {
    orders,
    loading: ordersLoading,
    updatingOrderId,
    realtimeStatus,
    activityFeed,
    kpis,
    advanceOrderStatus,
  } = useOrders(restaurantId);

  const restaurantName =
    hotel.profile.restaurantName ||
    auth?.user?.name ||
    auth?.user?.Name ||
    'Pearson Restaurant';

  const chat = useAdminChat(restaurantName, threadId);
  const feedback = useFeedback(restaurantId);

  const [feedbackFilter, setFeedbackFilter] = useState<FeedbackFilter>('all');
  const [selectedTranscript, setSelectedTranscript] =
    useState<FeedbackItem | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('general');

  const whatsAppConnected = Boolean(
    hotel.whatsAppStatus.connected ||
      hotel.whatsAppStatus.botConnected ||
      hotel.whatsAppStatus.connection === 'open',
  );

  const filteredFeedback = useMemo(() => {
    if (feedbackFilter === 'attention') {
      return feedback.feedbackList.filter((f) => f.rating <= 3);
    }
    if (feedbackFilter === 'highlights') {
      return feedback.feedbackList.filter((f) => f.rating === 5);
    }
    return feedback.feedbackList;
  }, [feedback.feedbackList, feedbackFilter]);

  const handleNavigate = (route: DashboardRouteKey) => {
    navigate(ROUTE_PATHS[route]);
  };

  return (
    <DashboardLayout
      activeRoute={activeRoute}
      onNavigate={handleNavigate}
      restaurantName={restaurantName}
      whatsAppConnected={whatsAppConnected}
      realtimeStatus={realtimeStatus}
      acceptingOrders={hotel.profile.acceptingOrders}
      onToggleAcceptingOrders={(next) => void hotel.toggleAcceptingOrders(next)}
    >
      {activeRoute === 'overview' && (
        <div className="space-y-6">
          <KpiStrip kpis={kpis} currency={hotel.profile.currency} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <OrderQueue
                orders={orders}
                loading={ordersLoading}
                currency={hotel.profile.currency}
                updatingOrderId={updatingOrderId}
                onAdvanceStatus={advanceOrderStatus}
              />
            </div>
            <div className="lg:col-span-4">
              <LiveActivityFeed events={activityFeed} />
            </div>
          </div>
        </div>
      )}

      {activeRoute === 'copilot' && (
        <AdminChat
          sessions={chat.sessions}
          activeSession={chat.activeSession}
          activeSessionId={chat.activeSessionId}
          isSending={chat.isSending}
          onSelectSession={chat.setActiveSessionId}
          onNewSession={chat.createNewSession}
          onSendMessage={chat.sendMessage}
        />
      )}

      {activeRoute === 'feedback' && (
        <div className="space-y-5">
          <SentimentOverview
            averageRating={feedback.summary.averageRating}
            totalReviews={feedback.summary.totalReviews}
            positivePct={feedback.summary.positivePct}
            neutralPct={feedback.summary.neutralPct}
            negativePct={feedback.summary.negativePct}
          />

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: 'All Feedback' },
                { key: 'attention', label: 'Needs Attention (≤ 3★)' },
                { key: 'highlights', label: '5★ Highlights' },
              ] as { key: FeedbackFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFeedbackFilter(tab.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  feedbackFilter === tab.key
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {feedback.loading ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Loading customer reviews...
            </div>
          ) : filteredFeedback.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              No reviews match this filter.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredFeedback.map((item) => (
                <FeedbackCard
                  key={item.id}
                  item={item}
                  onViewTranscript={setSelectedTranscript}
                  onReplyViaWhatsApp={feedback.replyViaWhatsApp}
                />
              ))}
            </div>
          )}

          <TranscriptDrawer
            item={selectedTranscript}
            onClose={() => setSelectedTranscript(null)}
          />
        </div>
      )}

      {activeRoute === 'settings' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            {SETTINGS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSettingsTab(tab.key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  settingsTab === tab.key
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'bg-white text-zinc-600 ring-1 ring-inset ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-800 dark:hover:bg-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {settingsTab === 'general' && (
            <GeneralSettingsTab
              profile={hotel.profile}
              saving={hotel.saving}
              onSave={hotel.updateProfile}
            />
          )}

          {settingsTab === 'menu-rag' && (
            <MenuRagTab
              documents={hotel.documents}
              menuItems={hotel.menuItems}
              currency={hotel.profile.currency}
              onUploadDocument={hotel.uploadMenuDocument}
              onRemoveDocument={hotel.removeDocument}
              onToggleMenuItemStock={async (id) => {
                const target = hotel.menuItems.find(
                  (m) => String(m.id) === String(id),
                );
                if (target) {
                  await hotel.toggleMenuItemStock(target);
                }
              }}
              onAddMenuItem={async (item) => {
                await hotel.addMenuItem({
                  name: item.name,
                  category: item.category,
                  price: item.price,
                  description: item.description ?? '',
                  available: true,
                });
              }}
              onRemoveMenuItem={hotel.removeMenuItem}
            />
          )}

          {settingsTab === 'whatsapp-bot' && (
            <WhatsAppConfigTab
              whatsAppStatus={hotel.whatsAppStatus}
              qrPayload={hotel.qrPayload}
              botConfig={hotel.botConfig}
              onRefreshStatus={hotel.refreshWhatsAppStatus}
              onFetchQr={hotel.fetchWhatsAppQr}
              onPairWhatsApp={hotel.pairWhatsApp}
              onUpdateBotConfig={hotel.updateBotConfig}
            />
          )}

          {settingsTab === 'security' && (
            <SecurityTab onChangePassword={hotel.changeAdminPassword} />
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default DashboardPage;
