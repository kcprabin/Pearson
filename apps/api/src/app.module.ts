import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { fileURLToPath } from 'node:url';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { BaileysModule } from './bailey/bailey.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HotelModule } from './hotel/hotel.module.js';
import { KafkaModule } from './kafka/kafka.module.js';
import { KnowledgeModule } from './knowledge/knowledge.module.js';
import { OrdersModule } from './orders/orders.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: fileURLToPath(new URL('../../../.env', import.meta.url)),
    }),
    DatabaseModule,
    KafkaModule,
    AuthModule,
    OrdersModule,
    KnowledgeModule,
    BaileysModule,
    HotelModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
