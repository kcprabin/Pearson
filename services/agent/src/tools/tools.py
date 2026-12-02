from __future__ import annotations

import os
from typing import Annotated, Optional
from uuid import uuid4

import requests
from langchain_core.tools import tool
from langgraph.prebuilt import InjectedState
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from ..contracts import (
    KAFKA_TOPICS,
    OrderCreatedEvent,
    OrderType,
    OrderUpdatedEvent,
)
from ..kafka import send_message
from ..rag.embending import get_vector_store


def _api_base() -> str:
    return os.getenv("API_URL", "http://localhost:3000").rstrip("/")


def _post_to_backend(endpoint: str, payload: dict) -> dict:
    url = f"{_api_base()}{endpoint}"
    clean_payload = {k: v for k, v in payload.items() if v is not None}

    try:
        response = requests.post(
            url,
            json=clean_payload,
            headers={"Content-Type": "application/json"},
            timeout=10,
        )
        response.raise_for_status()
        return {"status": "success", "data": response.json() if response.text else {}}
    except requests.exceptions.HTTPError as e:
        error_detail = e.response.text if e.response is not None else str(e)
        return {
            "status": "error",
            "message": f"API Error ({e.response.status_code}): {error_detail}",
        }
    except requests.exceptions.RequestException as e:
        return {"status": "error", "message": f"Connection failed: {str(e)}"}


def _fetch_customer_orders(bot_id: str, sender_jid: str) -> list[dict]:
    url = f"{_api_base()}/orders/by-customer"
    try:
        response = requests.get(
            url,
            params={"botId": bot_id, "senderJid": sender_jid},
            timeout=10,
        )
        response.raise_for_status()
        body = response.json() if response.text else {}
        data = body.get("data", [])
        return data if isinstance(data, list) else []
    except Exception:
        return []


# --- Pydantic Tool Input Schemas ---


class UpdateRestaurantInfoInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    thread_id: Annotated[str, InjectedState("thread_id")] = ""
    restaurant_name: Optional[str] = Field(
        None, alias="RestaurantName", description="Updated name of the restaurant."
    )
    address: Optional[str] = Field(None, description="Updated street address.")
    phone_number: Optional[str] = Field(
        None, alias="phoneNumber", description="Updated primary phone number."
    )
    email: Optional[str] = Field(None, description="Updated contact email.")
    owner_name: Optional[str] = Field(
        None, alias="ownerName", description="Updated owner's full name."
    )
    owner_email: Optional[str] = Field(
        None, alias="ownerEmail", description="Updated owner's email address."
    )
    owner_phone_number: Optional[str] = Field(
        None, alias="ownerPhoneNumber", description="Updated owner's phone number."
    )


class TakeOrderInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    items: list[str] = Field(
        ...,
        min_length=1,
        description="Confirmed list of items with quantities (e.g., ['2x Margherita Pizza', '1x Cold Brew']).",
    )
    price: float = Field(
        ..., ge=0, description="Confirmed total order price."
    )
    order_type: OrderType = Field(
        default="takeaway",
        description="Order fulfillment type: 'dine-in', 'takeaway', or 'delivery'.",
    )
    special_requests: Optional[str] = Field(
        default=None,
        description="Optional dietary notes, spice level, or delivery instructions.",
    )
    confirmed: bool = Field(
        default=False,
        description="Must be true ONLY after the customer has explicitly confirmed the itemized summary and total.",
    )
    customer_display_name: Optional[str] = Field(
        default=None,
        description="Optional customer name if provided in conversation.",
    )
    bot_id: Annotated[str, InjectedState("bot_id")] = ""
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0
    restaurant_name: Annotated[str, InjectedState("restaurant_name")] = "Restaurant"
    sender_jid: Annotated[str, InjectedState("sender_jid")] = ""
    customer_name: Annotated[Optional[str], InjectedState("customer_name")] = None


class OrderStatusLookupInput(BaseModel):
    order_code: Optional[str] = Field(
        default=None,
        description="Optional order reference code (e.g., ORD-1A2B3C) if provided by the customer.",
    )
    bot_id: Annotated[str, InjectedState("bot_id")] = ""
    sender_jid: Annotated[str, InjectedState("sender_jid")] = ""


class CancelOrderInput(BaseModel):
    order_code: Optional[str] = Field(
        default=None,
        description="Optional order reference code to cancel. If omitted, cancels the latest active order.",
    )
    reason: Optional[str] = Field(
        default="Requested by customer on WhatsApp",
        description="Short reason for cancelling the order.",
    )
    confirmed: bool = Field(
        default=False,
        description="Must be true ONLY when the customer explicitly asked to cancel.",
    )
    bot_id: Annotated[str, InjectedState("bot_id")] = ""
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0
    sender_jid: Annotated[str, InjectedState("sender_jid")] = ""


class SubmitFeedbackInput(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    feedback_text: str = Field(
        ..., alias="feedbackText", description="The detailed feedback message."
    )
    rating: int = Field(
        5, ge=1, le=5, description="Numeric rating from 1 (worst) to 5 (best)."
    )
    customer_display_name: Optional[str] = Field(
        default=None, description="Customer name if known."
    )
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0
    restaurant_name: Annotated[str, InjectedState("restaurant_name")] = "Restaurant"
    sender_jid: Annotated[str, InjectedState("sender_jid")] = ""
    customer_name: Annotated[Optional[str], InjectedState("customer_name")] = None


class VectorSearchMenuInput(BaseModel):
    query: str = Field(
        ...,
        description="Specific dish name, ingredient, category, dietary question, or restaurant policy to search for.",
    )
    top_k: int = Field(
        default=5,
        ge=1,
        le=10,
        description="Number of top matching knowledge sections to retrieve.",
    )
    bot_id: Annotated[str, InjectedState("bot_id")] = ""


class SuggestMenuInput(BaseModel):
    user_preferences: str = Field(
        ...,
        description="Customer's mood, taste preferences, spice level, budget, or dietary needs.",
    )
    bot_id: Annotated[str, InjectedState("bot_id")] = ""


class DisplayFullMenuInput(BaseModel):
    bot_id: Annotated[str, InjectedState("bot_id")] = ""


# --- LangChain Tools ---


@tool(args_schema=UpdateRestaurantInfoInput)
def update_restaurant_info(
    thread_id: Annotated[str, InjectedState("thread_id")] = "",
    restaurant_name: Optional[str] = None,
    address: Optional[str] = None,
    phone_number: Optional[str] = None,
    email: Optional[str] = None,
    owner_name: Optional[str] = None,
    owner_email: Optional[str] = None,
    owner_phone_number: Optional[str] = None,
) -> str:
    """Updates restaurant contact and owner information. Only pass fields that changed."""
    if not thread_id:
        return "Error: Conversation thread ID is missing."

    payload = {
        "RestaurantName": restaurant_name,
        "address": address,
        "phoneNumber": phone_number,
        "email": email,
        "ownerName": owner_name,
        "ownerEmail": owner_email,
        "ownerPhoneNumber": owner_phone_number,
    }
    clean = {k: v for k, v in payload.items() if v is not None}
    if not clean:
        return "No fields were provided to update."

    result = _post_to_backend(f"/hotel/update-restro/{thread_id}", clean)
    if result["status"] == "success":
        return "Restaurant information updated successfully."
    return result["message"]


@tool(args_schema=SubmitFeedbackInput)
def submit_feedback(
    feedback_text: str,
    rating: int = 5,
    customer_display_name: Optional[str] = None,
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0,
    restaurant_name: Annotated[str, InjectedState("restaurant_name")] = "Restaurant",
    sender_jid: Annotated[str, InjectedState("sender_jid")] = "",
    customer_name: Annotated[Optional[str], InjectedState("customer_name")] = None,
) -> str:
    """Submits a customer's feedback and rating (1-5) for the active restaurant."""
    if not restaurant_id:
        return "Error: Restaurant context is missing."

    username = (
        customer_display_name
        or customer_name
        or (sender_jid.split("@")[0] if sender_jid else "WhatsApp Guest")
    )
    result = _post_to_backend(
        f"/hotel/feedback/{restaurant_id}",
        {
            "username": username,
            "restaurantName": restaurant_name,
            "feedbackText": feedback_text,
            "rating": rating,
        },
    )
    if result["status"] == "success":
        return "Thank you! Feedback submitted successfully."
    return result["message"]


@tool(args_schema=TakeOrderInput)
def take_order(
    items: list[str],
    price: float,
    order_type: OrderType = "takeaway",
    special_requests: Optional[str] = None,
    confirmed: bool = False,
    customer_display_name: Optional[str] = None,
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0,
    restaurant_name: Annotated[str, InjectedState("restaurant_name")] = "Restaurant",
    sender_jid: Annotated[str, InjectedState("sender_jid")] = "",
    customer_name: Annotated[Optional[str], InjectedState("customer_name")] = None,
) -> str:
    """Validates and dispatches a CONFIRMED customer order to Kafka / backend."""
    if not confirmed:
        return (
            "Order NOT submitted yet: ask the customer to confirm the itemized list, "
            "order type (dine-in/takeaway/delivery), and total price before calling take_order with confirmed=True."
        )

    if not bot_id or not restaurant_id or not sender_jid:
        return "Error: Missing tenant or customer WhatsApp context for order placement."

    display_username = (
        customer_display_name
        or customer_name
        or sender_jid.split("@")[0]
    )

    event = OrderCreatedEvent(
        order_code=f"ORD-{uuid4().hex[:6].upper()}",
        bot_id=str(bot_id),
        restaurant_id=int(restaurant_id),
        restaurant_name=restaurant_name or "Restaurant",
        sender_jid=sender_jid,
        username=display_username,
        items=items,
        price=float(price),
        order_type=order_type,
        special_requests=special_requests,
        order_status="pending",
    )

    kafka_sent = send_message(
        topic=KAFKA_TOPICS["ORDER_CREATED"],
        message=event.model_dump(),
        key=str(bot_id),
    )

    if kafka_sent:
        return (
            f"Order {event.order_code} confirmed and dispatched to kitchen via Kafka. "
            f"Items: {', '.join(event.items)}. Total: ${event.price:.2f}. "
            "An automated WhatsApp receipt will be delivered shortly."
        )

    # HTTP fallback if Kafka broker is temporarily unavailable
    fallback = _post_to_backend(
        f"/hotel/order/{restaurant_id}",
        {
            "username": event.username,
            "restaurantName": event.restaurant_name,
            "items": event.items,
            "price": event.price,
            "orderType": event.order_type,
            "specialRequests": event.special_requests,
            "senderJid": event.sender_jid,
            "orderCode": event.order_code,
            "botId": event.bot_id,
        },
    )
    if fallback["status"] == "success":
        return (
            f"Order {event.order_code} confirmed and saved to the kitchen. "
            f"Total: ${event.price:.2f}."
        )
    return fallback["message"]


@tool(args_schema=OrderStatusLookupInput)
def get_order_status(
    order_code: Optional[str] = None,
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
    sender_jid: Annotated[str, InjectedState("sender_jid")] = "",
) -> str:
    """Checks live status of the customer's recent or specified order(s)."""
    if not bot_id or not sender_jid:
        return "Unable to check order status without customer session context."

    orders = _fetch_customer_orders(str(bot_id), sender_jid)
    if not orders:
        return "I could not find any recent orders linked to your WhatsApp number."

    if order_code:
        normalized = order_code.strip().upper()
        matched = [
            o
            for o in orders
            if str(o.get("orderCode") or "").upper() == normalized
            or str(o.get("id")) == order_code.strip()
        ]
        if matched:
            orders = matched

    lines = []
    for order in orders[:3]:
        code = order.get("orderCode") or f"#{order.get('id')}"
        status = str(order.get("orderStatus", "pending")).upper()
        items = ", ".join(order.get("items") or [])
        price = float(order.get("price") or 0)
        lines.append(f"- {code}: {status} | {items} (${price:.2f})")

    return "Your recent order status:\n" + "\n".join(lines)


@tool(args_schema=CancelOrderInput)
def cancel_order(
    order_code: Optional[str] = None,
    reason: Optional[str] = "Cancelled by customer on WhatsApp",
    confirmed: bool = False,
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
    restaurant_id: Annotated[int, InjectedState("restaurant_id")] = 0,
    sender_jid: Annotated[str, InjectedState("sender_jid")] = "",
) -> str:
    """Cancels an active customer order (`pending` or `preparing`) and publishes order.updated."""
    if not confirmed:
        return "Please confirm with the customer which order they want to cancel before calling cancel_order(confirmed=True)."

    if not bot_id or not restaurant_id or not sender_jid:
        return "Unable to cancel order without active tenant and customer context."

    orders = _fetch_customer_orders(str(bot_id), sender_jid)
    cancellable = [
        o
        for o in orders
        if o.get("orderStatus") in {"pending", "preparing"}
    ]
    if order_code:
        normalized = order_code.strip().upper()
        cancellable = [
            o
            for o in cancellable
            if str(o.get("orderCode") or "").upper() == normalized
            or str(o.get("id")) == order_code.strip()
        ]

    if not cancellable:
        return "No active cancellable order (pending or preparing) was found for your WhatsApp number."

    target = cancellable[0]
    event = OrderUpdatedEvent(
        order_id=int(target["id"]),
        order_code=target.get("orderCode"),
        bot_id=str(bot_id),
        restaurant_id=int(restaurant_id),
        sender_jid=sender_jid,
        order_status="cancelled",
        reason=reason,
    )

    kafka_sent = send_message(
        topic=KAFKA_TOPICS["ORDER_UPDATED"],
        message=event.model_dump(),
        key=str(bot_id),
    )

    if kafka_sent:
        code = event.order_code or f"#{event.order_id}"
        return f"Cancellation request for order {code} has been dispatched."

    fallback = _post_to_backend(
        f"/hotel/updateOrderStatus/{event.order_id}",
        {"status": "cancelled", "reason": reason},
    )
    if fallback["status"] == "success":
        code = event.order_code or f"#{event.order_id}"
        return f"Order {code} has been cancelled."
    return fallback["message"]


@tool(args_schema=DisplayFullMenuInput)
def display_menu(
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
) -> str:
    """Retrieves the complete menu and restaurant policies scoped strictly to this bot_id."""
    if not bot_id:
        return "No restaurant knowledge context is available yet."

    store = get_vector_store()
    EmbeddingStore = store.EmbeddingStore
    CollectionStore = store.CollectionStore

    with store._make_sync_session() as session:
        stmt = (
            select(EmbeddingStore.document)
            .join(
                CollectionStore,
                EmbeddingStore.collection_id == CollectionStore.uuid,
            )
            .where(CollectionStore.name == store.collection_name)
            .where(EmbeddingStore.cmetadata["bot_id"].astext == str(bot_id))
        )
        rows = session.execute(stmt).scalars().all()

    if not rows:
        return "No menu or policy documents have been uploaded for this restaurant yet."

    return "Restaurant Menu & Policies:\n\n" + "\n\n---\n\n".join(rows)


@tool(args_schema=VectorSearchMenuInput)
def vector_search_menu(
    query: str,
    top_k: int = 5,
    min_similarity: float = 0.38,
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
) -> str:
    """Searches pgvector strictly filtered by bot_id for menu items, prices, availability, and restaurant policies."""
    if not bot_id:
        return "Restaurant bot_id context is missing."
    if not query.strip():
        return "Please provide a search query."

    results = get_vector_store().similarity_search_with_score(
        query=query,
        k=top_k,
        filter={"bot_id": str(bot_id)},
    )

    matched_chunks = []
    for doc, cosine_distance in results:
        similarity = 1.0 - cosine_distance
        if similarity >= min_similarity:
            matched_chunks.append(
                f"[Match: {similarity:.2f}]\n{doc.page_content}"
            )

    if not matched_chunks:
        return "No matching menu items or policy details found for this restaurant."

    return "\n\n---\n\n".join(matched_chunks)


@tool(args_schema=SuggestMenuInput)
def suggest_items_from_menu(
    user_preferences: str,
    bot_id: Annotated[str, InjectedState("bot_id")] = "",
) -> str:
    """Recommends diverse dishes from the menu filtered strictly by bot_id."""
    if not bot_id:
        return "Restaurant bot_id context is missing."

    results = get_vector_store().max_marginal_relevance_search(
        query=user_preferences,
        k=5,
        fetch_k=15,
        filter={"bot_id": str(bot_id)},
    )

    if not results:
        return "No suggestions available on this restaurant's menu yet."

    return "Recommended options from the menu:\n\n" + "\n\n---\n\n".join(
        doc.page_content for doc in results
    )


tools = [
    display_menu,
    vector_search_menu,
    suggest_items_from_menu,
    take_order,
    get_order_status,
    cancel_order,
    submit_feedback,
    update_restaurant_info,
]
