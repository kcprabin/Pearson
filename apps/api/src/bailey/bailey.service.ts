import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  KAFKA_TOPICS,
  schema,
  type AgentMessageResponsePayload,
  type BaileysQrPayload,
  type BaileysStatusPayload,
  type BotReplyReadyEvent,
  type IncomingWhatsAppMessagePayload,
  type WhatsAppConnectionState,
} from '@Pearson/database';
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import axios from 'axios';
import { eq } from 'drizzle-orm';
import { rm } from 'node:fs/promises';
import pino from 'pino';
import QRCode from 'qrcode';
import qrcode from 'qrcode-terminal';
import { AuthService, type BotIdentityInput } from '../auth/auth.service.js';
import { DRIZZLE } from '../database/database.module.js';
import { EventPattern } from '../kafka/event-pattern.decorator.js';

const { restaurantsTable } = schema;

export interface BotIdentity extends BotIdentityInput {}

export function extractBotIdentity(user?: {
  id?: string;
  name?: string;
}): BotIdentity | null {
  if (!user?.id) {
    return null;
  }
  const botJid = jidNormalizedUser(user.id);
  const phoneNumber = botJid.split('@')[0]?.replace(/\D/g, '') ?? '';
  const botId = phoneNumber || botJid;
  const profileName = user.name?.trim() || undefined;
  return { botId, botJid, phoneNumber, profileName };
}

export function isIgnoredRemoteJid(remoteJid?: string | null): boolean {
  if (!remoteJid) {
    return true;
  }
  const normalized = remoteJid.trim().toLowerCase();
  return (
    normalized === 'status@broadcast' ||
    normalized.endsWith('@broadcast') ||
    normalized.endsWith('@newsletter') ||
    normalized.endsWith('@g.us')
  );
}

export function extractMessageText(message: WAMessage): string | undefined {
  const content = message.message;
  if (!content) {
    return undefined;
  }

  const rawText =
    content.conversation ??
    content.extendedTextMessage?.text ??
    content.imageMessage?.caption ??
    content.documentMessage?.caption ??
    content.buttonsResponseMessage?.selectedDisplayText ??
    content.listResponseMessage?.title;

  const trimmed = rawText?.trim();
  return trimmed ? trimmed : undefined;
}

@Injectable()
export class BaileysService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BaileysService.name);
  private socket: WASocket | null = null;
  private connectionState: WhatsAppConnectionState = 'closed';
  private pairingReady = false;
  private latestQr: string | null = null;
  private latestQrDataUrl: string | null = null;
  private lastPrintedQr: string | null = null;
  private botIdentity: BotIdentity | null = null;
  private provisionedSummary: {
    provisioned: boolean;
    newlyCreated: boolean;
    botId: string | null;
    username: string | null;
    restaurantName: string | null;
  } = {
    provisioned: false,
    newlyCreated: false,
    botId: null,
    username: null,
    restaurantName: null,
  };
  private pairingRequest?: Promise<string>;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private isShuttingDown = false;

  constructor(
    @Inject(DRIZZLE) private readonly database: any,
    private readonly authService: AuthService,
  ) {}

  onModuleInit(): void {
    if (
      process.env.DISABLE_BAILEYS === 'true' ||
      process.env.NODE_ENV === 'test'
    ) {
      return;
    }
    this.connectToWhatsApp().catch((error) => {
      this.logger.error('WhatsApp Baileys initialization failed.', error);
    });
  }

  onModuleDestroy(): void {
    this.isShuttingDown = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private getAuthPath(): string {
    return process.env.BAILEYS_AUTH_DIR || './auth_info_baileys';
  }

  private scheduleReconnect(): void {
    if (
      this.isShuttingDown ||
      this.reconnectTimer ||
      process.env.NODE_ENV === 'test'
    ) {
      return;
    }

    this.reconnectAttempts += 1;
    const delayMs = Math.min(
      1000 * 2 ** Math.min(this.reconnectAttempts - 1, 5),
      30000,
    );
    this.logger.warn(
      `Scheduling WhatsApp reconnect attempt ${this.reconnectAttempts} in ${delayMs}ms.`,
    );
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectToWhatsApp().catch((error) => {
        this.logger.error('WhatsApp reconnect failed.', error);
      });
    }, delayMs);
  }

  async connectToWhatsApp(): Promise<void> {
    if (this.socket && this.connectionState !== 'closed') {
      return;
    }

    const authPath = this.getAuthPath();
    this.logger.log(`Starting WhatsApp session with auth path ${authPath}.`);
    let authState = await useMultiFileAuthState(authPath);
    if (!authState.state.creds.registered && authState.state.creds.pairingCode) {
      this.logger.warn('Discarding incomplete WhatsApp pairing session.');
      await rm(authPath, { recursive: true, force: true });
      authState = await useMultiFileAuthState(authPath);
    }

    const { state, saveCreds } = authState;
    const { version } = await fetchLatestBaileysVersion();

    const socket = makeWASocket({
      version,
      logger: pino({ level: 'silent' }),
      auth: state,
      browser: ['Pearson', 'Chrome', '1.0.0'],
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 30000,
    });

    this.socket = socket;
    this.connectionState = 'connecting';
    this.pairingReady = false;
    this.latestQr = null;
    this.latestQrDataUrl = null;

    this.logger.log(
      `Socket created (registered=${Boolean(state.creds.registered)}). Waiting for connection.`,
    );

    socket.ev.on('creds.update', saveCreds);

    socket.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') {
        return;
      }

      for (const message of messages) {
        if (message.key.fromMe) {
          continue;
        }
        if (isIgnoredRemoteJid(message.key.remoteJid)) {
          continue;
        }
        await this.handleIncomingMessage(message);
      }
    });

    socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr && !socket.authState.creds.registered) {
        this.pairingReady = true;
        this.latestQr = qr;

        try {
          this.latestQrDataUrl = await QRCode.toDataURL(qr, {
            width: 320,
            margin: 2,
          });
        } catch {
          this.latestQrDataUrl = null;
        }

        if (
          qr !== this.lastPrintedQr &&
          process.env.BAILEYS_SUPPRESS_LOG_QR !== 'true'
        ) {
          this.lastPrintedQr = qr;
          QRCode.toString(qr, { type: 'terminal', small: true, scale: 1 })
            .then((str: string) => {
              process.stdout.write(`\n${str}\n`);
            })
            .catch(() => {
              qrcode.generate(qr, { small: true });
            });
          this.logger.log(
            'WhatsApp QR ready. Scan it once under WhatsApp > Linked Devices.',
          );
        }
      }

      if (connection === 'close') {
        if (this.socket !== socket) {
          return;
        }
        this.connectionState = 'closed';
        this.pairingReady = false;
        this.latestQr = null;
        this.latestQrDataUrl = null;
        this.lastPrintedQr = null;
        this.socket = null;

        const disconnectError = lastDisconnect?.error as
          | { output?: { statusCode?: number }; message?: string }
          | undefined;
        const statusCode = disconnectError?.output?.statusCode;
        this.logger.warn(
          `WhatsApp connection closed${statusCode ? ` (${statusCode})` : ''}: ${disconnectError?.message ?? 'unknown reason'}`,
        );

        const incompletePairing = !socket.authState.creds.registered;
        const shouldReconnect =
          statusCode !== DisconnectReason.loggedOut &&
          statusCode !== DisconnectReason.connectionReplaced;

        if (statusCode === DisconnectReason.loggedOut) {
          await rm(authPath, { recursive: true, force: true });
          this.botIdentity = null;
          this.logger.warn(
            'WhatsApp session logged out. Auth state cleared; restart or scan QR to re-link.',
          );
          if (incompletePairing) {
            this.scheduleReconnect();
          }
        } else if (statusCode === DisconnectReason.connectionReplaced) {
          this.logger.warn(
            'WhatsApp session replaced by another connection. Not reconnecting automatically.',
          );
        } else if (shouldReconnect) {
          this.scheduleReconnect();
        }
      } else if (connection === 'open') {
        this.connectionState = 'open';
        this.reconnectAttempts = 0;
        this.pairingReady = false;
        this.latestQr = null;
        this.latestQrDataUrl = null;
        this.lastPrintedQr = null;

        const identity = extractBotIdentity(socket.user);
        if (!identity) {
          this.logger.warn(
            'WhatsApp connection open, but socket.user.id is unavailable.',
          );
          return;
        }

        this.botIdentity = identity;
        this.logger.log(
          `Connected to WhatsApp (bot_id=${identity.botId}, jid=${identity.botJid}).`,
        );

        await this.onSessionOpen(identity);
      }
    });
  }

  async onSessionOpen(identity: BotIdentity): Promise<void> {
    try {
      const result = await this.authService.provisionForBot(identity);
      this.provisionedSummary = {
        provisioned: true,
        newlyCreated: result.created,
        botId: identity.botId,
        username: result.restaurant.username,
        restaurantName: result.restaurant.restaurantName,
      };

      if (result.created && result.credentials) {
        const selfMessage = [
          '🎉 *Pearson Restaurant Assistant Linked!*',
          '',
          `Restaurant: *${result.restaurant.restaurantName}*`,
          `Bot ID: \`${identity.botId}\``,
          `Dashboard URL: ${result.credentials.dashboardUrl}`,
          `Login ID: \`${result.credentials.username}\``,
          `Temporary Password: \`${result.credentials.password}\``,
          '',
          'Log in to the dashboard to upload your menu, pricing, and policies.',
        ].join('\n');

        try {
          await this.sendTextMessage(identity.botJid, selfMessage);
          this.logger.log(
            `Sent onboarding credentials self-message to ${identity.botJid}.`,
          );
        } catch (sendError) {
          this.logger.warn(
            `Could not send self-message credentials to ${identity.botJid}: ${sendError instanceof Error ? sendError.message : String(sendError)}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Automated onboarding failed for bot_id=${identity.botId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async resolveSenderJid(remoteJid: string): Promise<string> {
    let normalized = jidNormalizedUser(remoteJid);
    if (normalized.endsWith('@lid') && this.socket) {
      try {
        const pnJid =
          await this.socket.signalRepository.lidMapping.getPNForLID(normalized);
        if (pnJid) {
          normalized = jidNormalizedUser(pnJid);
        }
      } catch {
        // Keep normalized LID if mapping is unavailable
      }
    }
    return normalized;
  }

  private async handleIncomingMessage(message: WAMessage): Promise<void> {
    const remoteJid = message.key.remoteJid;
    if (!remoteJid) {
      return;
    }

    const identity =
      this.botIdentity ?? extractBotIdentity(this.socket?.user ?? undefined);
    if (!identity) {
      this.logger.warn(
        'Cannot process incoming WhatsApp message: bot identity is not initialized yet.',
      );
      return;
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.botId, identity.botId),
    });

    if (!restaurant) {
      this.logger.warn(
        `No restaurant provisioned for bot_id=${identity.botId}; ignoring incoming message.`,
      );
      return;
    }

    const senderJid = await this.resolveSenderJid(remoteJid);
    const mediaMessage = (message.message?.imageMessage ??
      message.message?.documentMessage) as
      | { mimetype?: string; fileName?: string; caption?: string }
      | undefined;

    const text = extractMessageText(message);
    if (mediaMessage && !text) {
      await this.maybeHandleOwnerMenuMedia(
        message,
        remoteJid,
        senderJid,
        identity.botId,
        restaurant,
        mediaMessage,
      );
      return;
    }

    if (!text) {
      return;
    }

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );
    const payload: IncomingWhatsAppMessagePayload = {
      bot_id: identity.botId,
      senderJid,
      customerName: message.pushName?.trim() || undefined,
      message: text,
      thread_id: `${identity.botId}:${senderJid}`,
      restaurant_id: restaurant.id,
      restaurantName: restaurant.restaurantName,
      timestamp:
        typeof message.messageTimestamp === 'number'
          ? message.messageTimestamp
          : String(message.messageTimestamp ?? Date.now()),
    };

    try {
      const response = await axios.post<AgentMessageResponsePayload>(
        `${agentUrl}/agent/message`,
        payload,
        { timeout: 60000 },
      );

      const replyText = response.data?.reply ?? response.data?.message;
      if (replyText) {
        await this.sendTextMessage(remoteJid, replyText);
      }

      this.logger.log(
        `Processed incoming message from ${senderJid} [bot_id=${identity.botId}, intent=${response.data?.intent ?? 'UNKNOWN'}].`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to forward message from ${senderJid} to LangGraph agent: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async maybeHandleOwnerMenuMedia(
    message: WAMessage,
    remoteJid: string,
    senderJid: string,
    botId: string,
    restaurant: any,
    mediaMessage: { mimetype?: string; fileName?: string },
  ): Promise<void> {
    const senderDigits = senderJid.split('@')[0]?.replace(/\D/g, '') ?? '';
    const ownerDigits = String(restaurant.ownerPhoneNumber ?? '').replace(/\D/g, '');
    if (!ownerDigits || senderDigits !== ownerDigits) {
      return;
    }

    const mimeType = mediaMessage.mimetype?.toLowerCase() ?? '';
    const isPdf = mimeType === 'application/pdf';
    const isImage = mimeType.startsWith('image/');
    if (!isPdf && !isImage) {
      return;
    }

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );
    try {
      const fileBytes = await downloadMediaMessage(message, 'buffer', {});
      const ext = isPdf ? '.pdf' : mimeType.includes('png') ? '.png' : '.jpg';
      const filename = mediaMessage.fileName?.trim() || `menu-${Date.now()}${ext}`;
      const exactBytes = new Uint8Array(fileBytes.length);
      exactBytes.set(fileBytes);

      const formData = new FormData();
      formData.append('bot_id', botId);
      formData.append('restaurant_id', String(restaurant.id));
      formData.append('restaurantName', restaurant.restaurantName);
      formData.append('ownerName', restaurant.ownerName);
      formData.append(
        'file',
        new Blob([exactBytes.buffer], {
          type: mimeType || 'application/octet-stream',
        }),
        filename,
      );

      await axios.post(`${agentUrl}/rag/ingest-file`, formData, {
        timeout: 120000,
      });
      await this.sendTextMessage(
        remoteJid,
        'Menu file received and indexed into your Knowledge Base.',
      );
    } catch (error) {
      this.logger.error(
        `Owner menu media ingestion failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @EventPattern(KAFKA_TOPICS.BOT_REPLY_READY)
  async handleBotReplyReadyEvent(payload: BotReplyReadyEvent): Promise<void> {
    if (!payload || !payload.sender_jid || !payload.message) {
      return;
    }

    const activeBotId = this.botIdentity?.botId;
    if (activeBotId && payload.bot_id && payload.bot_id !== activeBotId) {
      this.logger.warn(
        `Skipping bot.reply.ready for bot_id=${payload.bot_id} (active bot_id=${activeBotId}).`,
      );
      return;
    }

    if (!this.socket || this.connectionState !== 'open') {
      this.logger.warn(
        `WhatsApp socket not open; cannot deliver bot.reply.ready to ${payload.sender_jid}.`,
      );
      return;
    }

    try {
      await this.sendTextMessage(payload.sender_jid, payload.message);
      this.logger.log(
        `Delivered Kafka ${payload.message_type} reply to ${payload.sender_jid} (bot_id=${payload.bot_id}).`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send Kafka bot.reply.ready to ${payload.sender_jid}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private requestPairingCodeAfterDelay(
    socket: WASocket,
    cleanPhone: string,
  ): Promise<string> {
    if (this.pairingRequest) {
      return this.pairingRequest;
    }

    const request = (async () => {
      if (socket.authState) {
        await new Promise((resolve) => setTimeout(resolve, 6000));
      }
      if (this.socket !== socket || socket.authState.creds.registered) {
        throw new Error('Connection Closed');
      }
      return socket.requestPairingCode(cleanPhone);
    })();

    this.pairingRequest = request.finally(() => {
      this.pairingRequest = undefined;
    });
    return this.pairingRequest;
  }

  async initializePairing(phone: string): Promise<{ pairingCode: string }> {
    const cleanPhone = phone.replace(/\D/g, '');
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const socket = this.socket;
      const registered = socket?.authState?.creds?.registered ?? false;
      if (socket && !registered) {
        try {
          const code = await this.requestPairingCodeAfterDelay(
            socket,
            cleanPhone,
          );
          return { pairingCode: code };
        } catch (error) {
          if (
            !(error instanceof Error) ||
            !error.message.toLowerCase().includes('connection closed')
          ) {
            throw error;
          }
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    throw new ServiceUnavailableException(
      'WhatsApp is not ready for pairing yet. Wait for the connection to initialize and try again.',
    );
  }

  getStatus(): BaileysStatusPayload & {
    setup: {
      provisioned: boolean;
      newlyCreated: boolean;
      botId: string | null;
      username: string | null;
      restaurantName: string | null;
    };
  } {
    const registered = Boolean(this.socket?.authState?.creds?.registered);
    const connected = this.connectionState === 'open';
    const roleStatus = {
      connection: this.connectionState,
      pairingReady: this.pairingReady,
      registered,
    };

    return {
      connection: this.connectionState,
      connected,
      registered,
      pairingReady: this.pairingReady,
      botId: this.botIdentity?.botId ?? null,
      botJid: this.botIdentity?.botJid ?? null,
      phoneNumber: this.botIdentity?.phoneNumber ?? null,
      profileName: this.botIdentity?.profileName ?? null,
      qrAvailable: Boolean(this.latestQr && !registered && !connected),
      receiver: roleStatus,
      bot: roleStatus,
      setup: this.provisionedSummary,
    };
  }

  getQr(): BaileysQrPayload {
    const registered = Boolean(this.socket?.authState?.creds?.registered);
    const connected = this.connectionState === 'open';

    return {
      connection: this.connectionState,
      connected,
      registered,
      botId: this.botIdentity?.botId ?? null,
      qr: connected || registered ? null : this.latestQr,
      qrDataUrl: connected || registered ? null : this.latestQrDataUrl,
    };
  }

  async sendTextMessage(phoneOrJid: string, message: string): Promise<void> {
    if (!this.socket || this.connectionState !== 'open') {
      throw new Error('WhatsApp connection is not established.');
    }

    const jid = phoneOrJid.includes('@')
      ? jidNormalizedUser(phoneOrJid)
      : `${phoneOrJid.replace(/\D/g, '')}@s.whatsapp.net`;

    await this.socket.sendMessage(jid, { text: message });
  }
}
