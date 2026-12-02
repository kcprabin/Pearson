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
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import type { Observable } from 'rxjs';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';
import { OrdersStreamService } from './orders-stream.service.js';
import { OrdersService } from './orders.service.js';

export class CreateTenantOrderDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsOptional()
  @IsString()
  restaurantName?: string;

  @IsArray()
  @IsString({ each: true })
  items: string[];

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  @IsIn(['dine-in', 'takeaway', 'delivery'])
  orderType?: 'dine-in' | 'takeaway' | 'delivery';

  @IsOptional()
  @IsString()
  specialRequests?: string;

  @IsOptional()
  @IsString()
  senderJid?: string;

  @IsOptional()
  @IsString()
  orderCode?: string;
}

export class UpdateTenantOrderStatusDto {
  @IsString()
  @IsIn(['pending', 'preparing', 'ready', 'completed', 'cancelled'])
  status: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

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
    @Body() body: CreateTenantOrderDto,
  ) {
    return this.ordersService.createOrderFromApi(req.user!.restaurantId, {
      username: body.username,
      restaurantName: body.restaurantName,
      items: body.items,
      price: body.price,
      orderType: body.orderType,
      specialRequests: body.specialRequests,
      senderJid: body.senderJid,
      orderCode: body.orderCode,
      botId: req.user!.botId,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':orderId/status')
  async updateTenantOrderStatus(
    @Req() req: AuthenticatedRequest,
    @Param('orderId') orderId: string,
    @Body() body: UpdateTenantOrderStatusDto,
  ) {
    return this.ordersService.updateOrderStatus(orderId, body.status, {
      tenantRestaurantId: req.user!.restaurantId,
      reason: body.reason,
    });
  }
}
