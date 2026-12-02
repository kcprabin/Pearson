import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Consumer, Kafka, Partitioners, Producer } from 'kafkajs';
import { KAFKA_TOPICS } from '@Pearson/database';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;
  private connectPromise: Promise<void> | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isShuttingDown = false;
  private readonly logger = new Logger(KafkaService.name);

  private readonly topics: string[] = [
    KAFKA_TOPICS.ORDER_CREATED,
    KAFKA_TOPICS.ORDER_UPDATED,
    KAFKA_TOPICS.BOT_REPLY_READY,
    KAFKA_TOPICS.KNOWLEDGE_UPDATED,
    KAFKA_TOPICS.RESTAURANT_PROVISIONED,
    KAFKA_TOPICS.RESTAURANT_CREATED_LEGACY,
  ];

  constructor() {
    const rawBrokers = process.env.KAFKA_BROKERS || 'localhost:9092';
    const brokers = rawBrokers
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    this.kafka = new Kafka({
      clientId: 'pearson-api',
      brokers,
      retry: {
        initialRetryTime: 500,
        retries: 5,
      },
    });
    this.producer = this.kafka.producer({
      createPartitioner: Partitioners.DefaultPartitioner,
    });
  }

  async onModuleInit(): Promise<void> {
    if (process.env.DISABLE_KAFKA === 'true') {
      return;
    }
    void this.ensureConnected().catch(() => {
      // Initial retry handled inside ensureConnected
    });
  }

  async onModuleDestroy(): Promise<void> {
    this.isShuttingDown = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    await this.disconnectProducer();
  }

  getKafkaClient(): Kafka {
    return this.kafka;
  }

  isProducerConnected(): boolean {
    return this.isConnected;
  }

  async ensureConnected(): Promise<boolean> {
    if (this.isConnected) {
      return true;
    }
    if (this.connectPromise) {
      await this.connectPromise;
      return this.isConnected;
    }

    this.connectPromise = this.connectProducer().finally(() => {
      this.connectPromise = null;
    });
    await this.connectPromise;
    return this.isConnected;
  }

  private async connectProducer(): Promise<void> {
    try {
      await this.producer.connect();
      const admin = this.kafka.admin();
      await admin.connect();
      await admin.createTopics({
        waitForLeaders: true,
        topics: this.topics.map((topic) => ({
          topic,
          numPartitions: 1,
          replicationFactor: 1,
        })),
      });
      await admin.disconnect();
      this.isConnected = true;
      this.logger.log('Kafka producer connected and topics verified.');
    } catch (error) {
      this.isConnected = false;
      this.logError('Kafka producer connection failed; scheduling retry.', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.isShuttingDown || this.reconnectTimer || process.env.NODE_ENV === 'test') {
      return;
    }
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.ensureConnected();
    }, 5000);
  }

  createConsumer(groupId: string): Consumer {
    return this.kafka.consumer({ groupId });
  }

  async sendMessage(
    topic: string,
    message: unknown,
    key?: string | null,
  ): Promise<boolean> {
    if (!this.isConnected) {
      await this.ensureConnected();
    }
    if (!this.isConnected) {
      this.logger.warn(
        `Kafka producer is not connected. Dropping message for topic "${topic}".`,
      );
      return false;
    }

    const data = typeof message === 'string' ? message : JSON.stringify(message);
    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: key ? String(key) : undefined,
            value: data,
          },
        ],
      });
      this.logger.log(
        `Event published to "${topic}"${key ? ` [key=${key}]` : ''}.`,
      );
      return true;
    } catch (error) {
      this.logError(`Error sending message to Kafka topic "${topic}".`, error);
      return false;
    }
  }

  async disconnectProducer(): Promise<void> {
    if (!this.isConnected) {
      return;
    }
    try {
      await this.producer.disconnect();
      this.isConnected = false;
      this.logger.log('Kafka producer disconnected.');
    } catch (error) {
      this.logError('Error disconnecting Kafka producer.', error);
    }
  }

  private logError(message: string, error: unknown): void {
    if (error instanceof Error) {
      this.logger.error(`${message} ${error.message}`);
      return;
    }
    this.logger.error(`${message} ${String(error)}`);
  }
}
