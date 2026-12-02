from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Thread

from dotenv import load_dotenv
from fastapi import FastAPI

from .contracts import KAFKA_TOPICS, KnowledgeUpdatedEvent
from .controllers import router
from .kafka import connect_kafka, consume_messages, disconnect_kafka
from .rag import sync_structured_knowledge

for parent in Path(__file__).resolve().parents:
    env_file = parent / ".env"
    if env_file.exists():
        load_dotenv(dotenv_path=env_file, override=False)
        break
else:
    load_dotenv(override=False)


def handle_knowledge_updated_event(message: dict) -> None:
    """Ingest structured menu & policy updates consumed from Kafka."""
    try:
        event = KnowledgeUpdatedEvent.model_validate(message)
        count = sync_structured_knowledge(event)
        print(
            f"[Kafka] Synchronized {count} pgvector chunks for bot_id={event.bot_id}."
        )
    except Exception as exc:
        print(f"[Kafka] Error processing knowledge.updated event: {exc}")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.getenv("DISABLE_KAFKA") != "true":
        try:
            connect_kafka()
            Thread(
                target=consume_messages,
                kwargs={
                    "topic": [KAFKA_TOPICS["KNOWLEDGE_UPDATED"]],
                    "handler": handle_knowledge_updated_event,
                    "group_id": "pearson-agent-rag",
                },
                daemon=True,
            ).start()
        except Exception as exc:
            print(f"Kafka startup skipped/deferred: {exc}")
    yield
    if os.getenv("DISABLE_KAFKA") != "true":
        disconnect_kafka()


app = FastAPI(title="Pearson LangGraph & RAG Agent", lifespan=lifespan)
app.include_router(router)
