from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field


KAFKA_TOPICS = {
    "ORDER_CREATED": "order.created",
    "ORDER_UPDATED": "order.updated",
    "BOT_REPLY_READY": "bot.reply.ready",
    "KNOWLEDGE_UPDATED": "knowledge.updated",
    "RESTAURANT_PROVISIONED": "restaurant.provisioned",
}

UserIntent = Literal["INQUIRY", "CREATE_ORDER", "ORDER_STATUS", "CANCEL_ORDER"]
OrderStatus = Literal["pending", "preparing", "ready", "completed", "cancelled"]
OrderType = Literal["dine-in", "takeaway", "delivery"]
BotReplyType = Literal["chat", "order_receipt", "order_status_update", "onboarding"]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class IntentClassification(BaseModel):
    """Structured intent classification emitted by the LangGraph router."""

    intent: UserIntent
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    reasoning: str = ""


class IncomingWhatsAppMessageRequest(BaseModel):
    """Contract for Baileys -> FastAPI LangGraph incoming message dispatch."""

    model_config = ConfigDict(populate_by_name=True)

    bot_id: str = Field(..., min_length=1, alias="botId")
    sender_jid: str = Field(..., min_length=1, alias="senderJid")
    customer_name: Optional[str] = Field(None, alias="customerName")
    message: str = Field(..., min_length=1)
    thread_id: Optional[str] = None
    restaurant_id: int = Field(..., gt=0)
    restaurant_name: Optional[str] = Field(None, alias="restaurantName")
    timestamp: Optional[str | int | float] = None


class AgentMessageResponse(BaseModel):
    """Contract for LangGraph -> Baileys synchronous reply + intent telemetry."""

    reply: str
    message: str
    intent: UserIntent
    bot_id: str
    senderJid: str
    thread_id: str
    order_code: Optional[str] = None


class MenuItemKnowledgeInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: int = Field(..., gt=0)
    name: str = Field(..., min_length=1)
    category: str = Field(default="Mains")
    price: float = Field(..., ge=0)
    description: str = Field(default="")
    available: bool = Field(default=True)


class KnowledgeUpdatedEvent(BaseModel):
    """Contract for NestJS -> Kafka / Agent structured knowledge synchronization."""

    model_config = ConfigDict(populate_by_name=True)

    eventId: str = Field(default_factory=lambda: uuid4().hex)
    bot_id: str = Field(..., min_length=1, alias="botId")
    restaurant_id: int = Field(..., gt=0, alias="restaurantId")
    restaurant_name: str = Field(default="Restaurant", alias="restaurantName")
    policies: str = Field(default="")
    menu_items: list[MenuItemKnowledgeInput] = Field(default_factory=list, alias="menuItems")
    updated_at: str = Field(default_factory=utc_now_iso, alias="updatedAt")


class OrderCreatedEvent(BaseModel):
    """Contract for LangGraph -> Kafka -> NestJS confirmed order persistence."""

    model_config = ConfigDict(populate_by_name=True)

    eventId: str = Field(default_factory=lambda: uuid4().hex)
    order_code: str = Field(default_factory=lambda: f"ORD-{uuid4().hex[:6].upper()}")
    bot_id: str = Field(..., min_length=1)
    restaurant_id: int = Field(..., gt=0)
    restaurant_name: str = Field(..., min_length=1)
    sender_jid: str = Field(..., min_length=1)
    username: str = Field(..., min_length=1)
    items: list[str] = Field(..., min_length=1)
    price: float = Field(..., ge=0)
    order_type: OrderType = Field(default="takeaway")
    special_requests: Optional[str] = None
    order_status: OrderStatus = Field(default="pending")
    created_at: str = Field(default_factory=utc_now_iso)


class OrderUpdatedEvent(BaseModel):
    """Contract for order status changes or customer cancellations across Kafka."""

    model_config = ConfigDict(populate_by_name=True)

    eventId: str = Field(default_factory=lambda: uuid4().hex)
    order_id: Optional[int] = Field(None, gt=0)
    order_code: Optional[str] = None
    bot_id: str = Field(..., min_length=1)
    restaurant_id: int = Field(..., gt=0)
    sender_jid: Optional[str] = None
    order_status: OrderStatus
    reason: Optional[str] = None
    updated_at: str = Field(default_factory=utc_now_iso)


class BotReplyReadyEvent(BaseModel):
    """Contract for NestJS / LangGraph -> Baileys WhatsApp outbound delivery."""

    model_config = ConfigDict(populate_by_name=True)

    eventId: str = Field(default_factory=lambda: uuid4().hex)
    bot_id: str = Field(..., min_length=1)
    restaurant_id: int = Field(..., gt=0)
    sender_jid: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1)
    message_type: BotReplyType = Field(default="chat")
    order_code: Optional[str] = None
    created_at: str = Field(default_factory=utc_now_iso)
