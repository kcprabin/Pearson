from __future__ import annotations

import json
import os
import threading
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from kafka import KafkaAdminClient, KafkaConsumer, KafkaProducer

kafkaactive: bool = False
kafka_admin_client: KafkaAdminClient | None = None
_producer_instance: KafkaProducer | None = None
_producer_lock = threading.Lock()


def _get_bootstrap_servers(server: str | None = None) -> list[str]:
    raw = server or os.getenv("KAFKA_BROKERS", "localhost:9092")
    return [b.strip() for b in raw.split(",") if b.strip()]


def get_kafka_admin_client() -> KafkaAdminClient:
    global kafka_admin_client
    if kafka_admin_client is None:
        kafka_admin_client = KafkaAdminClient(
            bootstrap_servers=_get_bootstrap_servers(),
            client_id="pearson-agent-admin",
        )
    return kafka_admin_client


def connect_kafka() -> bool:
    global kafkaactive
    try:
        admin = get_kafka_admin_client()
        admin.list_topics()
        kafkaactive = True
        print("Kafka is connected and active.")
        return True
    except Exception as e:
        kafkaactive = False
        print(f"Failed to connect to Kafka: {e}")
        return False


def _get_producer(server: str | None = None) -> KafkaProducer:
    global _producer_instance
    with _producer_lock:
        if _producer_instance is None:
            _producer_instance = KafkaProducer(
                bootstrap_servers=_get_bootstrap_servers(server),
                key_serializer=lambda k: k.encode("utf-8") if k is not None else None,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                retries=3,
                acks="all",
            )
        return _producer_instance


def connect_kafka_consumer(
    topic: str | list[str],
    group_id: str = "pearson-agent",
    max_records: int = 100,
) -> KafkaConsumer | None:
    topics = [topic] if isinstance(topic, str) else list(topic)
    try:
        consumer = KafkaConsumer(
            *topics,
            bootstrap_servers=_get_bootstrap_servers(),
            auto_offset_reset="earliest",
            enable_auto_commit=False,
            group_id=group_id,
            max_poll_records=max_records,
            value_deserializer=lambda x: json.loads(x.decode("utf-8")),
        )
        print(f"Kafka consumer created successfully for topics: {topics}.")
        return consumer
    except Exception as e:
        print(f"Failed to create Kafka consumer for {topics}: {e}")
        return None


def send_message(
    server: str | None = None,
    topic: str = "",
    message: Any = None,
    key: str | None = None,
) -> bool:
    """Publish a JSON payload to a Kafka topic, optionally keyed by bot_id."""
    if not topic:
        return False
    try:
        producer = _get_producer(server)
        future = producer.send(topic, key=key, value=message)
        future.get(timeout=5)
        producer.flush(timeout=5)
        print(f"Event published to topic '{topic}' [key={key}].")
        return True
    except Exception as e:
        print(f"Failed to publish Kafka message to '{topic}': {e}")
        return False


def consume_messages(
    topic: str | list[str],
    handler: Callable[[Any], None],
    group_id: str = "pearson-agent",
    max_workers: int = 4,
    batch_size: int = 50,
) -> None:
    """Consume Kafka messages with automatic reconnect retry."""
    consumer: KafkaConsumer | None = None
    while consumer is None:
        if not kafkaactive:
            connect_kafka()
        consumer = connect_kafka_consumer(topic, group_id, batch_size)
        if consumer is None:
            time.sleep(5)

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        while True:
            try:
                records = consumer.poll(timeout_ms=1000, max_records=batch_size)
                events = [
                    event
                    for partition in records.values()
                    for event in partition
                ]
                if not events:
                    continue

                futures = [executor.submit(handler, event.value) for event in events]
                for future in futures:
                    future.result()

                consumer.commit()
            except Exception as exc:
                print(f"Kafka consumer error on '{topic}': {exc}")
                time.sleep(2)


def disconnect_kafka() -> bool:
    global kafkaactive, kafka_admin_client, _producer_instance
    try:
        if _producer_instance is not None:
            _producer_instance.close(timeout=3)
            _producer_instance = None
        if kafka_admin_client is not None:
            kafka_admin_client.close()
            kafka_admin_client = None
        kafkaactive = False
        print("Kafka connection closed.")
        return True
    except Exception as e:
        print(f"Failed to close Kafka connection: {e}")
        kafkaactive = False
        return False
