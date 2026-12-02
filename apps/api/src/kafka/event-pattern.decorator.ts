import { SetMetadata } from '@nestjs/common';

export const KAFKA_EVENT_PATTERN = 'KAFKA_EVENT_PATTERN';

export interface KafkaMessageContext {
  topic: string;
  key: string | null;
  partition: number;
  offset: string;
}

export const EventPattern = (topic: string): MethodDecorator =>
  SetMetadata(KAFKA_EVENT_PATTERN, topic);
