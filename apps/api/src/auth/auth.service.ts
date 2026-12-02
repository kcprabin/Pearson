import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { KAFKA_TOPICS, schema, type RestaurantProvisionedEvent } from '@Pearson/database';
import { eq } from 'drizzle-orm';
import type { Request, Response } from 'express';
import jsonwebtoken from 'jsonwebtoken';
import { DRIZZLE } from '../database/database.module.js';
import { KafkaService } from '../kafka/kafka.service.js';
import {
  extractJwtFromRequest,
  verifyTenantJwt,
  type AuthenticatedTenant,
} from './jwt-auth.guard.js';
import {
  deriveUsername,
  generateTemporaryPassword,
  hashPassword,
  verifyPassword,
} from './password.util.js';

const { restaurantsTable } = schema;

export interface BotIdentityInput {
  botId: string;
  botJid: string;
  phoneNumber: string;
  profileName?: string;
}

export interface ProvisionedCredentials {
  username: string;
  password: string;
  dashboardUrl: string;
}

export interface ProvisionResult {
  created: boolean;
  botId: string;
  restaurant: SanitizedRestaurant;
  credentials?: ProvisionedCredentials;
}

export interface SanitizedRestaurant {
  id: number;
  botId: string | null;
  botJid: string | null;
  restaurantName: string;
  ownerName: string;
  username: string | null;
  phoneNumber: string | null;
  ownerPhoneNumber: string | null;
  address: string | null;
  email: string | null;
  ownerEmail: string | null;
  policies: string | null;
  thread_id: string | null;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly provisioningLocks = new Map<string, Promise<ProvisionResult>>();

  constructor(
    @Inject(DRIZZLE) private readonly database: any,
    private readonly kafkaService: KafkaService,
  ) {}

  sanitizeRestaurant(row: any): SanitizedRestaurant {
    return {
      id: row.id,
      botId: row.botId ?? null,
      botJid: row.botJid ?? null,
      restaurantName: row.restaurantName,
      ownerName: row.ownerName,
      username: row.username ?? null,
      phoneNumber: row.phoneNumber ?? null,
      ownerPhoneNumber: row.ownerPhoneNumber ?? null,
      address: row.address ?? null,
      email: row.email ?? null,
      ownerEmail: row.ownerEmail ?? null,
      policies: row.policies ?? null,
      thread_id: row.thread_id ?? null,
      createdAt: row.createdAt,
    };
  }

  getDashboardLoginUrl(): string {
    const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(
      /\/+$/,
      '',
    );
    return `${base}/login`;
  }

  async provisionForBot(identity: BotIdentityInput): Promise<ProvisionResult> {
    const existingLock = this.provisioningLocks.get(identity.botId);
    if (existingLock) {
      return existingLock;
    }

    const task = this.executeProvisionForBot(identity).finally(() => {
      this.provisioningLocks.delete(identity.botId);
    });
    this.provisioningLocks.set(identity.botId, task);
    return task;
  }

  private async executeProvisionForBot(
    identity: BotIdentityInput,
  ): Promise<ProvisionResult> {
    const { botId, botJid, phoneNumber, profileName } = identity;

    let existing = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.botId, botId),
    });

    if (!existing && phoneNumber) {
      existing = await this.database.query.restaurantsTable.findFirst({
        where: eq(restaurantsTable.phoneNumber, phoneNumber),
      });
      if (existing && !existing.botId) {
        const [updated] = await this.database
          .update(restaurantsTable)
          .set({
            botId,
            botJid,
            updatedAt: new Date(),
          })
          .where(eq(restaurantsTable.id, existing.id))
          .returning();
        existing = updated ?? existing;
      }
    }

    if (existing) {
      if (existing.botJid !== botJid) {
        const [updated] = await this.database
          .update(restaurantsTable)
          .set({ botJid, updatedAt: new Date() })
          .where(eq(restaurantsTable.id, existing.id))
          .returning();
        existing = updated ?? existing;
      }

      this.logger.log(
        `Existing tenant restored for bot_id=${botId} (restaurantId=${existing.id}, username=${existing.username}).`,
      );
      return {
        created: false,
        botId,
        restaurant: this.sanitizeRestaurant(existing),
      };
    }

    const username = await this.generateUniqueUsername(phoneNumber, profileName);
    const temporaryPassword = generateTemporaryPassword(16);
    const hashedPassword = hashPassword(temporaryPassword);
    const threadId = crypto.randomUUID();
    const fallbackName = phoneNumber
      ? `Pearson Kitchen ${phoneNumber.slice(-4)}`
      : `Pearson Kitchen ${botId.slice(0, 6)}`;
    const restaurantName = profileName?.trim() || fallbackName;
    const ownerName = profileName?.trim() || 'Restaurant Admin';

    const [created] = await this.database
      .insert(restaurantsTable)
      .values({
        botId,
        botJid,
        restaurantName,
        ownerName,
        phoneNumber: phoneNumber || undefined,
        username,
        password: hashedPassword,
        thread_id: threadId,
        policies:
          'Standard restaurant hours: 10:00 AM - 10:00 PM daily. Dine-in, takeaway, and local delivery available.',
      })
      .returning();

    const dashboardUrl = this.getDashboardLoginUrl();
    this.printProvisionedCredentialsBanner({
      botId,
      restaurantName,
      dashboardUrl,
      username,
      password: temporaryPassword,
    });

    const provisionedEvent: RestaurantProvisionedEvent = {
      eventId: crypto.randomUUID(),
      bot_id: botId,
      bot_jid: botJid,
      restaurant_id: created.id,
      restaurant_name: created.restaurantName,
      username,
      thread_id: threadId,
      created_at: new Date().toISOString(),
    };

    await this.kafkaService.sendMessage(
      KAFKA_TOPICS.RESTAURANT_PROVISIONED,
      provisionedEvent,
      botId,
    );
    await this.kafkaService.sendMessage(
      KAFKA_TOPICS.RESTAURANT_CREATED_LEGACY,
      {
        restaurant_id: created.id,
        bot_id: botId,
        restaurantName: created.restaurantName,
        ownerName: created.ownerName,
        thread_id: threadId,
      },
      botId,
    );

    return {
      created: true,
      botId,
      restaurant: this.sanitizeRestaurant(created),
      credentials: {
        username,
        password: temporaryPassword,
        dashboardUrl,
      },
    };
  }

  private async generateUniqueUsername(
    phoneNumber: string,
    profileName?: string,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = deriveUsername(phoneNumber, profileName);
      const conflict = await this.database.query.restaurantsTable.findFirst({
        where: eq(restaurantsTable.username, candidate),
      });
      if (!conflict) {
        return candidate;
      }
    }
    return `pearson_${Date.now().toString(36)}`;
  }

  private printProvisionedCredentialsBanner(info: {
    botId: string;
    restaurantName: string;
    dashboardUrl: string;
    username: string;
    password: string;
  }): void {
    const banner = [
      '',
      '==================================================================',
      '  PEARSON ADMIN DASHBOARD PROVISIONED (SAVE THESE CREDENTIALS)',
      '------------------------------------------------------------------',
      `  Bot ID        : ${info.botId}`,
      `  Restaurant    : ${info.restaurantName}`,
      `  Dashboard URL : ${info.dashboardUrl}`,
      `  Login ID      : ${info.username}`,
      `  Password      : ${info.password}`,
      '==================================================================',
      '',
    ].join('\n');

    process.stdout.write(banner);
    this.logger.log(
      `Provisioned new tenant for bot_id=${info.botId}, username=${info.username}`,
    );
  }

  async login(
    input: { username: string; password: string },
    res: Response,
  ) {
    const normalizedUsername = String(input.username ?? '').trim();
    const rawPassword = String(input.password ?? '');

    if (!normalizedUsername || !rawPassword) {
      throw new BadRequestException('Username and password are required.');
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.username, normalizedUsername),
    });

    if (!restaurant) {
      throw new NotFoundException('User does not exist.');
    }

    if (!restaurant.password || !verifyPassword(rawPassword, restaurant.password)) {
      throw new BadRequestException('Invalid username or password.');
    }

    const tokenPayload: AuthenticatedTenant = {
      id: restaurant.id,
      restaurantId: restaurant.id,
      botId: restaurant.botId ?? String(restaurant.id),
      username: restaurant.username ?? restaurant.ownerName,
      thread_id: restaurant.thread_id ?? String(restaurant.id),
      restaurantName: restaurant.restaurantName,
      ownerName: restaurant.ownerName,
    };

    const token = jsonwebtoken.sign(
      tokenPayload,
      process.env.JWT_SECRET ?? 'default_secret',
      { expiresIn: '7d' },
    );

    await this.database
      .update(restaurantsTable)
      .set({ token, updatedAt: new Date() })
      .where(eq(restaurantsTable.id, restaurant.id));

    res.cookie('access_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    return {
      statusCode: 200,
      statusbar: 200,
      message: 'Login successful.',
      data: {
        ...this.sanitizeRestaurant(restaurant),
        token,
      },
    };
  }

  async getProfileFromRequest(req: Request) {
    const token = extractJwtFromRequest(req);
    if (!token) {
      throw new UnauthorizedException('No access token provided.');
    }

    let decoded: AuthenticatedTenant;
    try {
      decoded = verifyTenantJwt(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired token.');
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, decoded.restaurantId),
    });

    if (!restaurant) {
      throw new UnauthorizedException('Restaurant account no longer exists.');
    }

    return {
      statusCode: 200,
      statusbar: 200,
      message: 'Profile fetched successfully.',
      data: this.sanitizeRestaurant(restaurant),
    };
  }

  async changePassword(
    tenant: AuthenticatedTenant,
    currentPassword: string,
    newPassword: string,
  ) {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException(
        'New password must be at least 8 characters long.',
      );
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, tenant.restaurantId),
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant account not found.');
    }

    if (!restaurant.password || !verifyPassword(currentPassword, restaurant.password)) {
      throw new BadRequestException('Current password is incorrect.');
    }

    await this.database
      .update(restaurantsTable)
      .set({
        password: hashPassword(newPassword),
        updatedAt: new Date(),
      })
      .where(eq(restaurantsTable.id, tenant.restaurantId));

    return {
      statusCode: 200,
      message: 'Password updated successfully.',
    };
  }

  logout(res: Response) {
    res.clearCookie('access_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
    });
    return {
      statusCode: 200,
      message: 'Logged out successfully.',
    };
  }
}
