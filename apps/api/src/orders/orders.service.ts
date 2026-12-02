import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ALLOWED_ORDER_STATUSES,
  KAFKA_TOPICS,
  schema,
  type BotReplyReadyEvent,
  type OrderCreatedEvent,
  type OrderRecordPayload,
  type OrderStatus,
  type OrderType,
  type OrderUpdatedEvent,
} from '@Pearson/database';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module.js';
import { EventPattern } from '../kafka/event-pattern.decorator.js';
import { KafkaService } from '../kafka/kafka.service.js';
import { OrdersStreamService } from './orders-stream.service.js';

const { ordersTable, restaurantsTable } = schema;

export interface CreateOrderInput {
  username: string;
  restaurantName?: string;
  items: string[];
  price: number;
  orderType?: OrderType;
  specialRequests?: string;
  senderJid?: string;
  orderCode?: string;
  botId?: string;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly handledEventIds = new Set<string>();

  constructor(
    @Inject(DRIZZLE) private readonly database: any,
    private readonly kafkaService: KafkaService,
    private readonly ordersStream: OrdersStreamService,
  ) {}

  private rememberEvent(eventId?: string): boolean {
    if (!eventId) return false;
    if (this.handledEventIds.has(eventId)) {
      return true;
    }
    this.handledEventIds.add(eventId);
    if (this.handledEventIds.size > 1000) {
      const oldest = this.handledEventIds.values().next().value;
      if (oldest) this.handledEventIds.delete(oldest);
    }
    return false;
  }

  private toOrderRecord(row: any): OrderRecordPayload {
    return {
      id: row.id,
      orderCode: row.orderCode ?? null,
      botId: row.botId ?? null,
      customerJid: row.customerJid ?? null,
      username: row.username,
      restaurantId: row.restaurantId,
      restaurantName: row.restaurantName,
      items: Array.isArray(row.items) ? row.items : [],
      price: Number(row.price ?? 0),
      orderType: row.orderType ?? 'takeaway',
      specialRequests: row.specialRequests ?? null,
      orderStatus: (row.orderStatus ?? 'pending') as OrderStatus,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : String(row.updatedAt ?? row.createdAt),
    };
  }

  private formatReceiptMessage(order: OrderRecordPayload): string {
    const code = order.orderCode || `ORD-${order.id}`;
    const itemsText = order.items.map((item) => `• ${item}`).join('\n');
    const extras = order.specialRequests
      ? `\nNotes: ${order.specialRequests}`
      : '';
    return [
      `🧾 *Order Confirmed — #${code}*`,
      `Restaurant: ${order.restaurantName}`,
      `Type: ${String(order.orderType).toUpperCase()}`,
      `Items:\n${itemsText}`,
      `Total: $${Number(order.price).toFixed(2)}${extras}`,
      `Status: *PENDING* (Sent to kitchen — we will notify you here as it progresses!)`,
    ].join('\n');
  }

  private formatStatusUpdateMessage(
    order: OrderRecordPayload,
    reason?: string | null,
  ): string {
    const code = order.orderCode || `ORD-${order.id}`;
    const statusLabel = order.orderStatus.toUpperCase();
    const notes: Record<string, string> = {
      pending: 'Your order is queued for kitchen review.',
      preparing: 'The kitchen has accepted your order and started preparing it!',
      ready: 'Your order is ready for pickup / dispatch!',
      completed: 'Your order has been completed. Thank you for dining with us!',
      cancelled: reason
        ? `Your order has been cancelled (${reason}).`
        : 'Your order has been cancelled.',
    };
    return [
      `🔔 *Order #${code} Status Update*`,
      `Status: *${statusLabel}*`,
      notes[order.orderStatus] ?? `Updated to ${statusLabel}.`,
    ].join('\n');
  }

  @EventPattern(KAFKA_TOPICS.ORDER_CREATED)
  async handleOrderCreatedEvent(payload: OrderCreatedEvent): Promise<void> {
    if (!payload || typeof payload !== 'object') {
      return;
    }
    if (this.rememberEvent(payload.eventId)) {
      return;
    }

    const botId = String(payload.bot_id ?? '').trim();
    const restaurant = await this.resolveRestaurant(payload.restaurant_id, botId);
    if (!restaurant) {
      this.logger.warn(
        `Ignoring order.created event: restaurant not found (bot_id=${botId}, restaurant_id=${payload.restaurant_id}).`,
      );
      return;
    }

    const orderCode =
      payload.order_code ||
      `ORD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const existing = await this.database.query.ordersTable.findFirst({
      where: eq(ordersTable.orderCode, orderCode),
    });
    if (existing) {
      this.logger.log(`Order ${orderCode} already persisted; skipping duplicate.`);
      return;
    }

    const [inserted] = await this.database
      .insert(ordersTable)
      .values({
        orderCode,
        botId: restaurant.botId ?? (botId || null),
        customerJid: payload.sender_jid || null,
        username: payload.username || 'WhatsApp Guest',
        restaurantId: restaurant.id,
        restaurantName: payload.restaurant_name || restaurant.restaurantName,
        items: Array.isArray(payload.items) ? payload.items : [],
        price: Number(payload.price ?? 0),
        orderType: payload.order_type || 'takeaway',
        specialRequests: payload.special_requests ?? null,
        orderStatus: 'pending',
      })
      .returning();

    const record = this.toOrderRecord(inserted);
    const resolvedBotId = record.botId ?? String(restaurant.id);

    this.ordersStream.emitOrderEvent({
      type: 'order.created',
      botId: resolvedBotId,
      restaurantId: restaurant.id,
      order: record,
      timestamp: new Date().toISOString(),
    });

    if (record.customerJid && resolvedBotId) {
      const replyEvent: BotReplyReadyEvent = {
        eventId: crypto.randomUUID(),
        bot_id: resolvedBotId,
        restaurant_id: restaurant.id,
        sender_jid: record.customerJid,
        message: this.formatReceiptMessage(record),
        message_type: 'order_receipt',
        order_code: record.orderCode,
        created_at: new Date().toISOString(),
      };
      await this.kafkaService.sendMessage(
        KAFKA_TOPICS.BOT_REPLY_READY,
        replyEvent,
        resolvedBotId,
      );
    }

    this.logger.log(
      `Persisted Kafka order.created ${orderCode} (id=${record.id}, bot_id=${resolvedBotId}).`,
    );
  }

  @EventPattern(KAFKA_TOPICS.ORDER_UPDATED)
  async handleOrderUpdatedEvent(
    payload: OrderUpdatedEvent & { source?: string },
  ): Promise<void> {
    if (!payload || typeof payload !== 'object') {
      return;
    }
    if (this.rememberEvent(payload.eventId) || payload.source === 'api') {
      return;
    }

    const status = payload.order_status;
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      this.logger.warn(`Ignoring order.updated with invalid status "${status}".`);
      return;
    }

    let targetOrder: any = null;
    if (payload.order_id) {
      targetOrder = await this.database.query.ordersTable.findFirst({
        where: eq(ordersTable.id, Number(payload.order_id)),
      });
    } else if (payload.order_code) {
      targetOrder = await this.database.query.ordersTable.findFirst({
        where: eq(ordersTable.orderCode, payload.order_code),
      });
    } else if (payload.bot_id && payload.sender_jid) {
      targetOrder = await this.database.query.ordersTable.findFirst({
        where: and(
          eq(ordersTable.botId, payload.bot_id),
          eq(ordersTable.customerJid, payload.sender_jid),
        ),
        orderBy: [desc(ordersTable.createdAt)],
      });
    }

    if (!targetOrder) {
      this.logger.warn(
        `Order not found for order.updated event (order_id=${payload.order_id}, order_code=${payload.order_code}).`,
      );
      return;
    }

    if (
      payload.bot_id &&
      targetOrder.botId &&
      targetOrder.botId !== payload.bot_id
    ) {
      this.logger.warn(
        `Tenant mismatch on order.updated: expected bot_id=${targetOrder.botId}, got ${payload.bot_id}.`,
      );
      return;
    }

    const [updated] = await this.database
      .update(ordersTable)
      .set({
        orderStatus: status,
        updatedAt: new Date(),
      })
      .where(eq(ordersTable.id, targetOrder.id))
      .returning();

    const record = this.toOrderRecord(updated);
    const resolvedBotId = record.botId ?? String(record.restaurantId);

    this.ordersStream.emitOrderEvent({
      type: 'order.updated',
      botId: resolvedBotId,
      restaurantId: record.restaurantId,
      order: record,
      timestamp: new Date().toISOString(),
    });

    if (record.customerJid && resolvedBotId) {
      const replyEvent: BotReplyReadyEvent = {
        eventId: crypto.randomUUID(),
        bot_id: resolvedBotId,
        restaurant_id: record.restaurantId,
        sender_jid: record.customerJid,
        message: this.formatStatusUpdateMessage(record, payload.reason),
        message_type: 'order_status_update',
        order_code: record.orderCode,
        created_at: new Date().toISOString(),
      };
      await this.kafkaService.sendMessage(
        KAFKA_TOPICS.BOT_REPLY_READY,
        replyEvent,
        resolvedBotId,
      );
    }
  }

  private async resolveRestaurant(restaurantId?: number, botId?: string) {
    if (botId) {
      const byBot = await this.database.query.restaurantsTable.findFirst({
        where: eq(restaurantsTable.botId, botId),
      });
      if (byBot) return byBot;
    }
    if (restaurantId && Number.isInteger(Number(restaurantId)) && Number(restaurantId) > 0) {
      return this.database.query.restaurantsTable.findFirst({
        where: eq(restaurantsTable.id, Number(restaurantId)),
      });
    }
    return null;
  }

  async createOrderFromApi(
    restaurantId: string | number,
    body: CreateOrderInput,
  ): Promise<{
    statusCode: number;
    statusbar: number;
    message: string;
    data: OrderRecordPayload;
  }> {
    const numericRestaurantId = Number(restaurantId);
    if (!Number.isInteger(numericRestaurantId) || numericRestaurantId <= 0) {
      throw new BadRequestException('Restaurant ID must be a positive integer.');
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, numericRestaurantId),
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant does not exist.');
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new BadRequestException('Order items cannot be empty.');
    }

    const orderCode =
      body.orderCode || `ORD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const existing = await this.database.query.ordersTable.findFirst({
      where: eq(ordersTable.orderCode, orderCode),
    });
    if (existing) {
      return {
        statusCode: 200,
        statusbar: 200,
        message: 'Order already exists.',
        data: this.toOrderRecord(existing),
      };
    }

    const resolvedBotId = body.botId || restaurant.botId || String(restaurant.id);

    const [created] = await this.database
      .insert(ordersTable)
      .values({
        orderCode,
        botId: restaurant.botId ?? body.botId ?? null,
        customerJid: body.senderJid ?? null,
        restaurantId: numericRestaurantId,
        username: body.username,
        restaurantName: body.restaurantName || restaurant.restaurantName,
        items: body.items,
        price: Number(body.price ?? 0),
        orderType: body.orderType ?? 'takeaway',
        specialRequests: body.specialRequests ?? null,
        orderStatus: 'pending',
      })
      .returning();

    const record = this.toOrderRecord(created);

    this.ordersStream.emitOrderEvent({
      type: 'order.created',
      botId: resolvedBotId,
      restaurantId: numericRestaurantId,
      order: record,
      timestamp: new Date().toISOString(),
    });

    const eventId = crypto.randomUUID();
    this.rememberEvent(eventId);
    const createdEvent: OrderCreatedEvent = {
      eventId,
      order_code: orderCode,
      bot_id: resolvedBotId,
      restaurant_id: numericRestaurantId,
      restaurant_name: record.restaurantName,
      sender_jid: body.senderJid || '',
      username: record.username,
      items: record.items,
      price: record.price,
      order_type: (record.orderType as OrderType) || 'takeaway',
      special_requests: record.specialRequests ?? null,
      order_status: 'pending',
      created_at: record.createdAt,
    };
    await this.kafkaService.sendMessage(
      KAFKA_TOPICS.ORDER_CREATED,
      createdEvent,
      resolvedBotId,
    );

    if (record.customerJid && resolvedBotId) {
      const replyEvent: BotReplyReadyEvent = {
        eventId: crypto.randomUUID(),
        bot_id: resolvedBotId,
        restaurant_id: numericRestaurantId,
        sender_jid: record.customerJid,
        message: this.formatReceiptMessage(record),
        message_type: 'order_receipt',
        order_code: record.orderCode,
        created_at: new Date().toISOString(),
      };
      await this.kafkaService.sendMessage(
        KAFKA_TOPICS.BOT_REPLY_READY,
        replyEvent,
        resolvedBotId,
      );
    }

    return {
      statusCode: 200,
      statusbar: 200,
      message: 'Order placed successfully.',
      data: record,
    };
  }

  async getOrders(restaurantId: string | number) {
    const numericRestaurantId = Number(restaurantId);
    if (!Number.isInteger(numericRestaurantId) || numericRestaurantId <= 0) {
      throw new BadRequestException('Restaurant ID must be a positive integer.');
    }

    const rows = await this.database.query.ordersTable.findMany({
      where: eq(ordersTable.restaurantId, numericRestaurantId),
      orderBy: [desc(ordersTable.createdAt)],
    });

    return {
      statusCode: 200,
      statusbar: 200,
      data: rows.map((row: any) => this.toOrderRecord(row)),
      message: 'Orders fetched successfully.',
    };
  }

  async getOrdersForCustomer(botId: string, senderJid: string) {
    if (!botId || !senderJid) {
      throw new BadRequestException('botId and senderJid are required.');
    }

    const rows = await this.database.query.ordersTable.findMany({
      where: and(
        eq(ordersTable.botId, botId),
        eq(ordersTable.customerJid, senderJid),
      ),
      orderBy: [desc(ordersTable.createdAt)],
      limit: 5,
    });

    return {
      statusCode: 200,
      data: rows.map((row: any) => this.toOrderRecord(row)),
    };
  }

  async updateOrderStatus(
    orderIdOrCode: string | number,
    status: string,
    options?: { tenantRestaurantId?: number; reason?: string },
  ) {
    if (!ALLOWED_ORDER_STATUSES.includes(status as OrderStatus)) {
      throw new BadRequestException('Invalid order status.');
    }

    const asNumber = Number(orderIdOrCode);
    const existing = Number.isInteger(asNumber) && asNumber > 0
      ? await this.database.query.ordersTable.findFirst({
          where: eq(ordersTable.id, asNumber),
        })
      : await this.database.query.ordersTable.findFirst({
          where: eq(ordersTable.orderCode, String(orderIdOrCode)),
        });

    if (!existing) {
      throw new NotFoundException('Order does not exist.');
    }

    if (
      options?.tenantRestaurantId &&
      existing.restaurantId !== options.tenantRestaurantId
    ) {
      throw new ForbiddenException('You do not have access to this order.');
    }

    const [updated] = await this.database
      .update(ordersTable)
      .set({
        orderStatus: status,
        updatedAt: new Date(),
      })
      .where(eq(ordersTable.id, existing.id))
      .returning();

    const record = this.toOrderRecord(updated);
    const resolvedBotId = record.botId ?? String(record.restaurantId);

    this.ordersStream.emitOrderEvent({
      type: 'order.updated',
      botId: resolvedBotId,
      restaurantId: record.restaurantId,
      order: record,
      timestamp: new Date().toISOString(),
    });

    const eventId = crypto.randomUUID();
    this.rememberEvent(eventId);
    const updatedEvent: OrderUpdatedEvent & { source: string } = {
      eventId,
      order_id: record.id,
      order_code: record.orderCode ?? null,
      bot_id: resolvedBotId,
      restaurant_id: record.restaurantId,
      sender_jid: record.customerJid ?? null,
      order_status: record.orderStatus,
      reason: options?.reason ?? null,
      updated_at: record.updatedAt,
      source: 'api',
    };
    await this.kafkaService.sendMessage(
      KAFKA_TOPICS.ORDER_UPDATED,
      updatedEvent,
      resolvedBotId,
    );

    if (record.customerJid && resolvedBotId) {
      const replyEvent: BotReplyReadyEvent = {
        eventId: crypto.randomUUID(),
        bot_id: resolvedBotId,
        restaurant_id: record.restaurantId,
        sender_jid: record.customerJid,
        message: this.formatStatusUpdateMessage(record, options?.reason),
        message_type: 'order_status_update',
        order_code: record.orderCode,
        created_at: new Date().toISOString(),
      };
      await this.kafkaService.sendMessage(
        KAFKA_TOPICS.BOT_REPLY_READY,
        replyEvent,
        resolvedBotId,
      );
    }

    return {
      statusCode: 200,
      statusbar: 200,
      data: record,
      message: 'Order status updated successfully.',
    };
  }
}
