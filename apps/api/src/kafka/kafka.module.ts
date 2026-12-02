import { Global, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { KafkaService } from './kafka.service.js';
import { KafkaConsumerService } from './kafka-consumer.service.js';

@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [KafkaService, KafkaConsumerService],
  exports: [KafkaService, KafkaConsumerService],
})
export class KafkaModule {}
