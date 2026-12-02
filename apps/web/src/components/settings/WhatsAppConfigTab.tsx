import React, { useState } from 'react';
import { QrCode, RefreshCw, Smartphone, X, Bot } from 'lucide-react';
import type {
  BaileysQrPayload,
  WhatsAppBotConfig,
  WhatsAppStatus,
} from '../../types/dashboard';

interface WhatsAppConfigTabProps {
  whatsAppStatus: WhatsAppStatus;
  qrPayload: BaileysQrPayload | null;
  botConfig: WhatsAppBotConfig;
  onRefreshStatus: () => Promise<void>;
  onFetchQr: () => Promise<BaileysQrPayload | null>;
  onPairWhatsApp: (phone: string) => Promise<unknown>;
  onUpdateBotConfig: (patch: Partial<WhatsAppBotConfig>) => void;
}

function formatUptime(seconds?: number): string {
  if (!seconds || seconds <= 0) return 'N/A';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export const WhatsAppConfigTab: React.FC<WhatsAppConfigTabProps> = ({
  whatsAppStatus,
  qrPayload,
  botConfig,
  onRefreshStatus,
  onFetchQr,
  onPairWhatsApp,
  onUpdateBotConfig,
}) => {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [pairingPhone, setPairingPhone] = useState('');
  const [loadingQr, setLoadingQr] = useState(false);
  const [keywordsInput, setKeywordsInput] = useState(
    botConfig.escalationKeywords.join(', '),
  );

  const isConnected =
    whatsAppStatus.connected ||
    whatsAppStatus.botConnected ||
    whatsAppStatus.connection === 'open';

  const handleOpenQrModal = async () => {
    setQrModalOpen(true);
    setLoadingQr(true);
    try {
      await onFetchQr();
    } finally {
      setLoadingQr(false);
    }
  };

  const handleSaveKeywords = () => {
    const parsed = keywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    onUpdateBotConfig({ escalationKeywords: parsed });
  };

  return (
    <div className="space-y-6">
      {/* Baileys Session Card */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                isConnected
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-rose-500/10 text-rose-500'
              }`}
            >
              <Smartphone size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Baileys WhatsApp Session
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isConnected
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isConnected ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Linked Number:{' '}
                <span className="font-['DM_Mono'] text-zinc-800 dark:text-zinc-200">
                  {whatsAppStatus.phoneNumber || whatsAppStatus.botId || 'Not linked'}
                </span>{' '}
                · Uptime: {formatUptime(whatsAppStatus.uptimeSeconds)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefreshStatus()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw size={13} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleOpenQrModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
            >
              <QrCode size={14} />
              View / Reconnect QR
            </button>
          </div>
        </div>
      </section>

      {/* Bot Automation Toggles */}
      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-5 flex items-center gap-2">
          <Bot size={18} className="text-violet-500" />
          <h3 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
            LangGraph Bot Behavior
          </h3>
        </div>

        <div className="space-y-4 divide-y divide-zinc-200 dark:divide-zinc-800">
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Auto-Confirm Orders
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Automatically send WhatsApp confirmation when LangGraph places an order.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={botConfig.autoConfirmOrders}
              aria-label="Toggle auto-confirm orders"
              onClick={() =>
                onUpdateBotConfig({
                  autoConfirmOrders: !botConfig.autoConfirmOrders,
                })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                botConfig.autoConfirmOrders
                  ? 'bg-emerald-500'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  botConfig.autoConfirmOrders ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Auto-Request Post-Delivery Feedback
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Prompt customers for a 1-5★ review via WhatsApp after order completion.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={botConfig.autoRequestFeedback}
              aria-label="Toggle auto-request feedback"
              onClick={() =>
                onUpdateBotConfig({
                  autoRequestFeedback: !botConfig.autoRequestFeedback,
                })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                botConfig.autoRequestFeedback
                  ? 'bg-emerald-500'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  botConfig.autoRequestFeedback ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Human Escalation Keywords
              </span>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Comma-separated triggers that immediately alert staff in the live feed.
              </p>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleSaveKeywords}
                  className="rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Apply
                </button>
              </div>
            </label>
          </div>
        </div>
      </section>

      {/* QR Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h4 className="font-['Space_Grotesk'] text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Connect Baileys WhatsApp
              </h4>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center text-center">
              {loadingQr ? (
                <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
                  Fetching QR code...
                </div>
              ) : qrPayload?.qrDataUrl ? (
                <img
                  src={qrPayload.qrDataUrl}
                  alt="WhatsApp Baileys QR Code"
                  className="h-52 w-52 rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800"
                />
              ) : (
                <div className="flex h-52 w-52 flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
                  {isConnected
                    ? 'Session is currently connected.'
                    : 'No QR payload available right now. Enter a phone number below to pair.'}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!pairingPhone.trim()) return;
                  void onPairWhatsApp(pairingPhone.trim()).then(() =>
                    onFetchQr(),
                  );
                }}
                className="mt-4 flex w-full gap-2"
              >
                <input
                  type="text"
                  placeholder="Phone number (e.g. 9779800000000)"
                  value={pairingPhone}
                  onChange={(e) => setPairingPhone(e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
                >
                  Pair
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
