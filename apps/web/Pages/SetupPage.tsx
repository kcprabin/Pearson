import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import type { BaileysQrPayload, WhatsAppStatus } from '../types/dashboard';

export const SetupPage: React.FC = () => {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [qrState, setQrState] = useState<BaileysQrPayload | null>(null);
  const [phone, setPhone] = useState('');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const poll = async () => {
      const [nextStatus, nextQr] = await Promise.all([
        api.getWhatsAppStatus(),
        api.getWhatsAppQr(),
      ]);
      if (!active) return;
      setStatus(nextStatus);
      setQrState(nextQr);
    };

    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setPairingBusy(true);
    setPairingError(null);
    try {
      const code = await api.pairWhatsApp(phone.trim());
      setPairingCode(code);
    } catch {
      setPairingError(
        'Could not generate pairing code yet. Wait a moment for WhatsApp socket initialization.',
      );
    } finally {
      setPairingBusy(false);
    }
  };

  const isConnected = Boolean(status?.connected || qrState?.connected);
  const username = status?.setup?.username ?? '';

  return (
    <div className="min-h-screen bg-[#f5f8f6] flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#113b3a] font-['Space_Grotesk'] text-lg font-bold text-[#d9e85a]">
              P
            </div>
            <div>
              <h1 className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">
                Pearson Single-Step Setup
              </h1>
              <p className="text-xs text-slate-500">
                Link your restaurant&apos;s WhatsApp once to provision your dashboard &amp; AI bot
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isConnected
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
              }`}
            />
            {isConnected ? 'Connected' : 'Waiting for QR Scan'}
          </span>
        </div>

        {isConnected ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 text-emerald-600 shrink-0" size={22} />
                <div>
                  <h2 className="font-['Space_Grotesk'] text-base font-bold text-emerald-950">
                    WhatsApp Linked &amp; Restaurant Provisioned
                  </h2>
                  <p className="mt-1 text-xs text-emerald-800 leading-relaxed">
                    Your temporary admin password was printed once in the backend terminal and sent as a WhatsApp self-message to your linked phone.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <div className="rounded-lg bg-white p-3 border border-emerald-100">
                  <span className="text-[10px] font-semibold uppercase text-slate-400">
                    Bot ID (Tenant Key)
                  </span>
                  <div className="mt-0.5 font-mono font-bold text-slate-800">
                    {status?.botId || qrState?.botId || 'Active'}
                  </div>
                </div>
                {username && (
                  <div className="rounded-lg bg-white p-3 border border-emerald-100">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Generated Login ID
                    </span>
                    <div className="mt-0.5 font-mono font-bold text-slate-800">
                      {username}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Link
              to={username ? `/login?username=${encodeURIComponent(username)}` : '/login'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#113b3a] py-3 text-xs font-bold text-white transition hover:bg-[#1a5250]"
            >
              <span>Proceed to Admin Login</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center">
              {qrState?.qrDataUrl ? (
                <>
                  <img
                    src={qrState.qrDataUrl}
                    alt="WhatsApp Link QR Code"
                    className="h-64 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                  />
                  <p className="mt-4 text-xs font-semibold text-slate-700">
                    Open WhatsApp &gt; Settings &gt; Linked Devices &gt; Link a Device
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    No forms required — scanning automatically creates your tenant account.
                  </p>
                </>
              ) : (
                <div className="py-12 flex flex-col items-center gap-3 text-slate-500">
                  <Loader2 size={28} className="animate-spin text-[#113b3a]" />
                  <p className="text-xs font-medium">
                    Initializing Baileys WhatsApp session...
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Smartphone size={15} className="text-[#113b3a]" />
                <span>Prefer phone-number pairing code?</span>
              </div>
              <form
                onSubmit={handleRequestPairingCode}
                className="mt-3 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone with country code (e.g. 15551234567)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#113b3a]"
                />
                <button
                  type="submit"
                  disabled={pairingBusy || !phone.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#d9e85a] px-4 py-2 text-xs font-bold text-[#143936] disabled:opacity-50"
                >
                  {pairingBusy ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : (
                    <QrCode size={13} />
                  )}
                  <span>Get Pairing Code</span>
                </button>
              </form>
              {pairingCode && (
                <div className="mt-3 rounded-lg bg-emerald-50 p-3 font-mono text-lg font-bold tracking-widest text-emerald-900">
                  {pairingCode}
                </div>
              )}
              {pairingError && (
                <p className="mt-2 text-xs text-rose-600">{pairingError}</p>
              )}
            </div>

            <div className="text-center text-xs text-slate-500">
              Already have credentials?{' '}
              <Link to="/login" className="font-semibold text-[#113b3a] underline">
                Go to Login
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SetupPage;
