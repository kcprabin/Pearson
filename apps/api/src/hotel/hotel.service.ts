import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { schema } from '@Pearson/database';
import axios from 'axios';
import { eq } from 'drizzle-orm';
import { AuthService } from '../auth/auth.service.js';
import { DRIZZLE } from '../database/database.module.js';
import { OrdersService } from '../orders/orders.service.js';
import type {
  feedbackDto,
  UpdateRestroDto,
} from './dto/createrestro.dto.js';

const { restaurantsTable, feedbackTable } = schema;

@Injectable()
export class HotelService {
  private readonly logger = new Logger(HotelService.name);

  constructor(
    @Inject(DRIZZLE) private readonly database: any,
    private readonly authService: AuthService,
    private readonly ordersService: OrdersService,
  ) {}

  async updateRestro(updateRestroDto: UpdateRestroDto) {
    const {
      thread_id,
      RestaurantName,
      address,
      phoneNumber,
      email,
      ownerName,
      ownerEmail,
      ownerPhoneNumber,
    } = updateRestroDto;

    if (!thread_id) {
      throw new BadRequestException('Thread ID is required.');
    }

    const existingRestaurant =
      await this.database.query.restaurantsTable.findFirst({
        where: eq(restaurantsTable.thread_id, thread_id),
      });

    if (!existingRestaurant) {
      throw new NotFoundException('Restaurant does not exist.');
    }

    const updateValues: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (RestaurantName !== undefined)
      updateValues.restaurantName = RestaurantName;
    if (address !== undefined) updateValues.address = address;
    if (phoneNumber !== undefined)
      updateValues.phoneNumber = String(phoneNumber);
    if (email !== undefined) updateValues.email = email;
    if (ownerName !== undefined) updateValues.ownerName = ownerName;
    if (ownerEmail !== undefined) updateValues.ownerEmail = ownerEmail;
    if (ownerPhoneNumber !== undefined) {
      updateValues.ownerPhoneNumber = String(ownerPhoneNumber);
    }

    if (Object.keys(updateValues).length === 1) {
      throw new BadRequestException(
        'At least one restaurant field is required to update.',
      );
    }

    try {
      await this.database
        .update(restaurantsTable)
        .set(updateValues)
        .where(eq(restaurantsTable.thread_id, thread_id));
    } catch (error) {
      this.logger.error('Error updating restaurant:', error);
      throw new InternalServerErrorException('Failed to update restaurant.');
    }

    return {
      statusCode: 200,
      statusbar: 200,
      message: 'Restaurant updated successfully.',
    };
  }

  async chatWithBot(thread_id: string, message: string) {
    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.thread_id, thread_id),
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant does not exist.');
    }

    const agentUrl = (process.env.AGENT_URL ?? 'http://localhost:8000').replace(
      /\/+$/,
      '',
    );
    const botId = restaurant.botId ?? String(restaurant.id);

    try {
      const response = await axios.post(
        `${agentUrl}/agent/message`,
        {
          bot_id: botId,
          senderJid: `dashboard:${thread_id}`,
          customerName: restaurant.ownerName,
          message,
          thread_id: `${botId}:dashboard`,
          restaurant_id: restaurant.id,
          restaurantName: restaurant.restaurantName,
        },
        { timeout: 60000 },
      );

      return {
        statusCode: 200,
        statusbar: 200,
        message: response.data?.reply ?? response.data?.message ?? '',
        intent: response.data?.intent,
      };
    } catch (error) {
      this.logger.warn(
        `Agent chat failed for thread_id=${thread_id}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        statusCode: 200,
        statusbar: 200,
        message:
          'Assistant is currently warming up. Please verify the Python agent service is running.',
      };
    }
  }

  async feedback(restaurant_id: string, feedback: feedbackDto) {
    const numericRestaurantId = Number(restaurant_id);
    if (!Number.isInteger(numericRestaurantId) || numericRestaurantId <= 0) {
      throw new BadRequestException('Restaurant ID must be a positive integer.');
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, numericRestaurantId),
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant does not exist.');
    }

    try {
      await this.database.insert(feedbackTable).values({
        restaurantId: numericRestaurantId,
        username: feedback.username,
        restaurantName: feedback.restaurantName,
        feedbackText: feedback.feedbackText,
        rating: feedback.rating ?? 5,
      });
    } catch (error) {
      this.logger.error('failed to insert feedback into database:', error);
      throw new InternalServerErrorException(
        'Failed to insert feedback into database.',
      );
    }

    return {
      statusCode: 200,
      statusbar: 200,
      message: 'Feedback sent to database successfully.',
    };
  }

  async getRestaurant(restaurant_id: string) {
    const numericRestaurantId = Number(restaurant_id);
    if (!Number.isInteger(numericRestaurantId) || numericRestaurantId <= 0) {
      throw new BadRequestException('Restaurant ID must be a positive integer.');
    }

    const restaurant = await this.database.query.restaurantsTable.findFirst({
      where: eq(restaurantsTable.id, numericRestaurantId),
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant does not exist.');
    }

    return {
      statusCode: 200,
      statusbar: 200,
      data: this.authService.sanitizeRestaurant(restaurant),
      message: 'Restaurant details fetched successfully.',
    };
  }

  async getFeedback(restaurant_id: string) {
    const numericRestaurantId = Number(restaurant_id);
    if (!Number.isInteger(numericRestaurantId) || numericRestaurantId <= 0) {
      throw new BadRequestException('Restaurant ID must be a positive integer.');
    }

    const feedback = await this.database.query.feedbackTable.findMany({
      where: eq(feedbackTable.restaurantId, numericRestaurantId),
    });

    return {
      statusCode: 200,
      statusbar: 200,
      data: feedback,
      message: 'Feedback fetched successfully.',
    };
  }

  async order(restaurantId: string, body: any) {
    return this.ordersService.createOrderFromApi(restaurantId, body);
  }

  async getOrders(restaurant_id: string) {
    return this.ordersService.getOrders(restaurant_id);
  }

  async updateOrderStatus(order_id: string, status: string, reason?: string) {
    return this.ordersService.updateOrderStatus(order_id, status, { reason });
  }
}
