import { Global, Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { OrdersStreamService } from './orders-stream.service.js';

@Global()
@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrdersStreamService],
  exports: [OrdersService, OrdersStreamService],
})
export class OrdersModule {}
