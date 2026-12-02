import {
  Body,
  Controller,
  Get,
  type MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';
import { OrdersStreamService } from './orders-stream.service.js';
import { OrdersService, type CreateOrderInput } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly ordersStream: OrdersStreamService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async listTenantOrders(@Req() req: AuthenticatedRequest) {
    return this.ordersService.getOrders(req.user!.restaurantId);
  }

  @Get('by-customer')
  async getByCustomer(
    @Query('botId') botId: string,
    @Query('senderJid') senderJid: string,
  ) {
    return this.ordersService.getOrdersForCustomer(botId, senderJid);
  }

  @UseGuards(JwtAuthGuard)
  @Sse('stream')
  streamTenantOrders(@Req() req: AuthenticatedRequest): Observable<MessageEvent> {
    return this.ordersStream.streamForTenant(
      req.user!.botId,
      req.user!.restaurantId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async createTenantOrder(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateOrderInput,
  ) {
    return this.ordersService.createOrderFromApi(req.user!.restaurantId, {
      ...body,
      botId: req.user!.botId,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':orderId/status')
  async updateTenantOrderStatus(
    @Req() req: AuthenticatedRequest,
    @Param('orderId') orderId: string,
    @Body() body: { status: string; reason?: string },
  ) {
    return this.ordersService.updateOrderStatus(orderId, body.status, {
      tenantRestaurantId: req.user!.restaurantId,
      reason: body.reason,
    });
  }
}
