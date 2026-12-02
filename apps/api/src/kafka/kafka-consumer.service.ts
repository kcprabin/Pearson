import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import type { Consumer } from 'kafkajs';
import {
  KAFKA_EVENT_PATTERN,
  type KafkaMessageContext,
} from './event-pattern.decorator.js';
import { KafkaService } from './kafka.service.js';

type EventHandler = (
  payload: unknown,
  context: KafkaMessageContext,
) => Promise<void> | void;

@Injectable()
export class KafkaConsumerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly handlers = new Map<string, EventHandler[]>();
  private consumer: Consumer | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private isShuttingDown = false;

  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly metadataScanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly kafkaService: KafkaService,
  ) {}

  onApplicationBootstrap(): void {
    this.registerDecoratedHandlers();

    if (
      process.env.DISABLE_KAFKA === 'true' ||
      process.env.NODE_ENV === 'test' ||
      this.handlers.size === 0
    ) {
      return;
    }

    void this.startConsumer();
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.consumer) {
      try {
        await this.consumer.disconnect();
      } catch (error) {
        this.logger.warn(
          `Error disconnecting Kafka consumer: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      this.consumer = null;
    }
  }

  private registerDecoratedHandlers(): void {
    const wrappers = [
      ...this.discoveryService.getProviders(),
      ...this.discoveryService.getControllers(),
    ];

    for (const wrapper of wrappers) {
      const instance = wrapper.instance as Record<string, unknown> | undefined;
      if (!instance || typeof instance !== 'object') {
        continue;
      }

      const prototype = Object.getPrototypeOf(instance) as object | null;
      if (!prototype) {
        continue;
      }

      const methodNames = this.metadataScanner.getAllMethodNames(prototype);
      for (const methodName of methodNames) {
        const methodRef = instance[methodName];
        if (typeof methodRef !== 'function') {
          continue;
        }

        const topic = this.reflector.get<string | undefined>(
          KAFKA_EVENT_PATTERN,
          methodRef,
        );
        if (!topic) {
          continue;
        }

        const boundHandler: EventHandler = (payload, context) =>
          (methodRef as EventHandler).call(instance, payload, context);

        const existing = this.handlers.get(topic) ?? [];
        existing.push(boundHandler);
        this.handlers.set(topic, existing);
        this.logger.log(
          `Registered @EventPattern("${topic}") -> ${wrapper.name ?? 'Provider'}.${methodName}`,
        );
      }
    }
  }

  private async startConsumer(): Promise<void> {
    const topics = Array.from(this.handlers.keys());
    if (topics.length === 0) {
      return;
    }

    try {
      await this.kafkaService.ensureConnected();
      const groupId =
        process.env.KAFKA_CONSUMER_GROUP || 'pearson-api-event-consumers';
      const consumer = this.kafkaService.createConsumer(groupId);
      await consumer.connect();

      for (const topic of topics) {
        await consumer.subscribe({ topic, fromBeginning: false });
      }

      await consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          const rawValue = message.value?.toString('utf8');
          if (!rawValue) {
            return;
          }

          let parsed: unknown = rawValue;
          try {
            parsed = JSON.parse(rawValue);
          } catch {
            // Leave raw string if non-JSON
          }

          const context: KafkaMessageContext = {
            topic,
            key: message.key?.toString('utf8') ?? null,
            partition,
            offset: message.offset,
          };

          const topicHandlers = this.handlers.get(topic) ?? [];
          for (const handler of topicHandlers) {
            try {
              await handler(parsed, context);
            } catch (error) {
              this.logger.error(
                `Error handling Kafka event on "${topic}": ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }
        },
      });

      this.consumer = consumer;
      this.logger.log(
        `Kafka consumer running for topics: ${topics.join(', ')}`,
      );
    } catch (error) {
      this.logger.warn(
        `Kafka consumer startup failed (${error instanceof Error ? error.message : String(error)}). Retrying in 5s...`,
      );
      if (!this.isShuttingDown && !this.retryTimer) {
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          void this.startConsumer();
        }, 5000);
      }
    }
  }
}
