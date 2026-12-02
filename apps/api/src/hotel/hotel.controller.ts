import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import {
  feedbackDto,
  orderByUserDto,
  UpdateRestroDto,
} from './dto/createrestro.dto.js';
import { HotelService } from './hotel.service.js';

@Controller('hotel')
export class HotelController {
  constructor(private readonly hotelService: HotelService) {}

  @Post('update-restro/:thread_id')
  async updateRestro(
    @Param('thread_id') thread_id: string,
    @Body() updateRestroDto: Omit<UpdateRestroDto, 'thread_id'>,
  ) {
    return this.hotelService.updateRestro({
      ...updateRestroDto,
      thread_id,
    });
  }

  @Post('sendMessage/:thread_id')
  async chatWithBot(
    @Param('thread_id') thread_id: string,
    @Body() body: { message: string },
  ) {
    return this.hotelService.chatWithBot(thread_id, body.message);
  }

  @Post('feedback/:restaurant_id')
  async feedback(
    @Param('restaurant_id') restaurant_id: string,
    @Body() body: feedbackDto,
  ) {
    return this.hotelService.feedback(restaurant_id, body);
  }

  @Get('getRestaurant/:restaurant_id')
  async getRestaurant(@Param('restaurant_id') restaurant_id: string) {
    return this.hotelService.getRestaurant(restaurant_id);
  }

  @Get('getFeedback/:restaurant_id')
  async getFeedback(@Param('restaurant_id') restaurant_id: string) {
    return this.hotelService.getFeedback(restaurant_id);
  }

  @Post('order/:restaurantId')
  async order(
    @Param('restaurantId') restaurantId: string,
    @Body() body: orderByUserDto,
  ) {
    return this.hotelService.order(restaurantId, body);
  }

  @Get('getOrders/:restaurant_id')
  async getOrders(@Param('restaurant_id') restaurant_id: string) {
    return this.hotelService.getOrders(restaurant_id);
  }

  @Post('updateOrderStatus/:order_id')
  async updateOrderStatus(
    @Param('order_id') order_id: string,
    @Body() body: { status: string; reason?: string },
  ) {
    return this.hotelService.updateOrderStatus(order_id, body.status, body.reason);
  }
}
