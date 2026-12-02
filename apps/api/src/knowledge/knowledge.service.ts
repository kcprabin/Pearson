import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  KAFKA_TOPICS,
  schema,
  type KnowledgeUpdatedEvent,
} from '@Pearson/database';
import axios from 'axios';
import { desc, eq } from 'drizzle-orm';
import type { AuthenticatedTenant } from '../auth/jwt-auth.guard.js';
import { DRIZZLE } from '../database/database.module.js';
import { KafkaService } from '../kafka/kafka.service.js';
import type { CreateMenuItemDto, UpdateMenuItemDto } from './knowledge.dto.js';

const { restaurantsTable, menuItemsTable, knowledgeDocumentsTable } = schema;

export interface UploadedKnowledgeFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);

  constructor(
    @Inject(DRIZZLE) private readonly database: any,
    private readonly kafkaService: KafkaService,
  ) {}

  private async getRestaurantForTenant(tenant: AuthenticatedTenant) {
    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, tenant.restaurantId),
    });
    if (!restaurant) {
      throw new NotFoundException('Restaurant not found.');
    }
    return restaurant;
  }

  private resolveBotId(restaurant: any, tenant?: AuthenticatedTenant): string {
    return (
      restaurant?.botId ||
      tenant?.botId ||
      String(restaurant?.id ?? tenant?.restaurantId ?? '')
    );
  }

  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async getKnowledgeBase(tenant: AuthenticatedTenant) {
    const restaurant = await this.getRestaurantForTenant(tenant);
    const botId = this.resolveBotId(restaurant, tenant);

    const [menuItems, documents] = await Promise.all([
      this.database.query.menuItemsTable.findMany({
        where: eq(menuItemsTable.restaurantId, restaurant.id),
        orderBy: [desc(menuItemsTable.createdAt)],
      }),
      this.database.query.knowledgeDocumentsTable.findMany({
        where: eq(knowledgeDocumentsTable.restaurantId, restaurant.id),
        orderBy: [desc(knowledgeDocumentsTable.createdAt)],
      }),
    ]);

    return {
      statusCode: 200,
      data: {
        restaurantId: restaurant.id,
        botId,
        restaurantName: restaurant.restaurantName,
        policies: restaurant.policies ?? '',
        menuItems,
        documents,
      },
    };
  }

  async createMenuItem(tenant: AuthenticatedTenant, dto: CreateMenuItemDto) {
    const restaurant = await this.getRestaurantForTenant(tenant);
    const botId = this.resolveBotId(restaurant, tenant);

    const [created] = await this.database
      .insert(menuItemsTable)
      .values({
        restaurantId: restaurant.id,
        botId,
        name: dto.name.trim(),
        category: dto.category?.trim() || 'Mains',
        price: Number(dto.price),
        description: dto.description?.trim() ?? '',
        available: dto.available ?? true,
      })
      .returning();

    const ragSynced = await this.syncStructuredKnowledge(restaurant);

    return {
      statusCode: 200,
      message: 'Menu item saved and knowledge sync triggered.',
      ragSynced,
      data: created,
    };
  }

  async updateMenuItem(
    tenant: AuthenticatedTenant,
    itemId: number,
    dto: UpdateMenuItemDto,
  ) {
    const existing = await this.database.query.menuItemsTable.findFirst({
      where: eq(menuItemsTable.id, itemId),
    });
    if (!existing) {
      throw new NotFoundException('Menu item not found.');
    }
    if (existing.restaurantId !== tenant.restaurantId) {
      throw new ForbiddenException('You do not have access to this menu item.');
    }

    const updateValues: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (dto.name !== undefined) updateValues.name = dto.name.trim();
    if (dto.category !== undefined) updateValues.category = dto.category.trim();
    if (dto.price !== undefined) updateValues.price = Number(dto.price);
    if (dto.description !== undefined) updateValues.description = dto.description.trim();
    if (dto.available !== undefined) updateValues.available = Boolean(dto.available);

    const [updated] = await this.database
      .update(menuItemsTable)
      .set(updateValues)
      .where(eq(menuItemsTable.id, itemId))
      .returning();

    const restaurant = await this.getRestaurantForTenant(tenant);
    const ragSynced = await this.syncStructuredKnowledge(restaurant);

    return {
      statusCode: 200,
      message: 'Menu item updated and knowledge sync triggered.',
      ragSynced,
      data: updated,
    };
  }

  async deleteMenuItem(tenant: AuthenticatedTenant, itemId: number) {
    const existing = await this.database.query.menuItemsTable.findFirst({
      where: eq(menuItemsTable.id, itemId),
    });
    if (!existing) {
      throw new NotFoundException('Menu item not found.');
    }
    if (existing.restaurantId !== tenant.restaurantId) {
      throw new ForbiddenException('You do not have access to this menu item.');
    }

    await this.database
      .delete(menuItemsTable)
      .where(eq(menuItemsTable.id, itemId));

    const restaurant = await this.getRestaurantForTenant(tenant);
    const ragSynced = await this.syncStructuredKnowledge(restaurant);

    return {
      statusCode: 200,
      message: 'Menu item deleted and knowledge base refreshed.',
      ragSynced,
    };
  }

  async updatePolicies(tenant: AuthenticatedTenant, policies: string) {
    const restaurant = await this.getRestaurantForTenant(tenant);

    const [updated] = await this.database
      .update(restaurantsTable)
      .set({
        policies: policies ?? '',
        updatedAt: new Date(),
      })
      .where(eq(restaurantsTable.id, restaurant.id))
      .returning();

    const ragSynced = await this.syncStructuredKnowledge(updated ?? restaurant);

    return {
      statusCode: 200,
      message: 'Restaurant policies saved and knowledge sync triggered.',
      ragSynced,
      data: {
        policies: (updated ?? restaurant).policies ?? '',
      },
    };
  }

  async uploadDocument(
    tenant: AuthenticatedTenant,
    file?: UploadedKnowledgeFile,
  ) {
    if (!file || !file.originalname || !file.buffer?.length) {
      throw new BadRequestException('A valid non-empty file is required.');
    }

    const allowedExtensions = new Set([
      '.pdf',
      '.png',
      '.jpg',
      '.jpeg',
      '.txt',
      '.md',
      '.csv',
      '.json',
    ]);
    const lowerName = file.originalname.toLowerCase();
    const ext = lowerName.includes('.')
      ? `.${lowerName.split('.').pop()}`
      : '';
    if (!allowedExtensions.has(ext)) {
      throw new BadRequestException(
        'Unsupported file format. Supported: PDF, PNG, JPG, JPEG, TXT, MD, CSV, JSON.',
      );
    }

    const restaurant = await this.getRestaurantForTenant(tenant);
    const botId = this.resolveBotId(restaurant, tenant);
    const docType = ext.replace('.', '').toUpperCase();

    const [createdDoc] = await this.database
      .insert(knowledgeDocumentsTable)
      .values({
        restaurantId: restaurant.id,
        botId,
        title: file.originalname,
        docType,
        fileSize: this.formatFileSize(file.size || file.buffer.length),
        status: 'indexing',
        chunksIndexed: 0,
      })
      .returning();

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );

    try {
      const exactBytes = new Uint8Array(file.buffer.length);
      exactBytes.set(file.buffer);

      const formData = new FormData();
      formData.append('bot_id', botId);
      formData.append('restaurant_id', String(restaurant.id));
      formData.append('document_id', String(createdDoc.id));
      formData.append('restaurantName', restaurant.restaurantName);
      formData.append('ownerName', restaurant.ownerName);
      formData.append(
        'file',
        new Blob([exactBytes.buffer], {
          type: file.mimetype || 'application/octet-stream',
        }),
        file.originalname,
      );

      const res = await axios.post(`${agentUrl}/rag/ingest-file`, formData, {
        timeout: 120000,
      });

      const chunksIndexed = Number(res.data?.chunks_indexed ?? 0);
      const [updatedDoc] = await this.database
        .update(knowledgeDocumentsTable)
        .set({
          status: 'indexed',
          chunksIndexed,
          updatedAt: new Date(),
        })
        .where(eq(knowledgeDocumentsTable.id, createdDoc.id))
        .returning();

      return {
        statusCode: 200,
        message: 'Document uploaded and indexed into pgvector.',
        data: updatedDoc,
      };
    } catch (error) {
      await this.database
        .update(knowledgeDocumentsTable)
        .set({
          status: 'failed',
          updatedAt: new Date(),
        })
        .where(eq(knowledgeDocumentsTable.id, createdDoc.id));

      const detail =
        axios.isAxiosError(error) && error.response?.data?.detail
          ? String(error.response.data.detail)
          : error instanceof Error
            ? error.message
            : 'Ingestion failed.';
      throw new BadRequestException(`Failed to index document: ${detail}`);
    }
  }

  async deleteDocument(tenant: AuthenticatedTenant, docId: number) {
    const existing = await this.database.query.knowledgeDocumentsTable.findFirst({
      where: eq(knowledgeDocumentsTable.id, docId),
    });
    if (!existing) {
      throw new NotFoundException('Document not found.');
    }
    if (existing.restaurantId !== tenant.restaurantId) {
      throw new ForbiddenException('You do not have access to this document.');
    }

    await this.database
      .delete(knowledgeDocumentsTable)
      .where(eq(knowledgeDocumentsTable.id, docId));

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );
    try {
      await axios.delete(`${agentUrl}/rag/documents/${docId}`, {
        params: { bot_id: existing.botId },
        timeout: 10000,
      });
    } catch (error) {
      this.logger.warn(
        `Could not remove pgvector entries for doc=${docId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return {
      statusCode: 200,
      message: 'Document deleted successfully.',
    };
  }

  async syncForTenant(tenant: AuthenticatedTenant) {
    const restaurant = await this.getRestaurantForTenant(tenant);
    const ragSynced = await this.syncStructuredKnowledge(restaurant);
    return {
      statusCode: 200,
      ragSynced,
      message: ragSynced
        ? 'Knowledge base synchronized to pgvector.'
        : 'Knowledge sync event queued via Kafka.',
    };
  }

  async syncStructuredKnowledge(restaurant: any): Promise<boolean> {
    const botId = this.resolveBotId(restaurant);
    const menuItems = await this.database.query.menuItemsTable.findMany({
      where: eq(menuItemsTable.restaurantId, restaurant.id),
    });

    const event: KnowledgeUpdatedEvent = {
      eventId: crypto.randomUUID(),
      bot_id: botId,
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.restaurantName,
      policies: restaurant.policies ?? '',
      menu_items: menuItems.map((item: any) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        price: Number(item.price),
        description: item.description ?? '',
        available: Boolean(item.available),
      })),
      updated_at: new Date().toISOString(),
    };

    await this.kafkaService.sendMessage(
      KAFKA_TOPICS.KNOWLEDGE_UPDATED,
      event,
      botId,
    );

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );
    try {
      await axios.post(`${agentUrl}/rag/sync-knowledge`, event, {
        timeout: 20000,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `Direct agent RAG sync failed for bot_id=${botId} (Kafka event sent): ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }
}
