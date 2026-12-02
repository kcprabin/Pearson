from __future__ import annotations

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage

from ..config import classify_user_intent, model
from ..utils.types import State


def _extract_latest_human_text(messages: list) -> str:
    for msg in reversed(messages):
        if isinstance(msg, HumanMessage):
            return str(msg.content)
        if isinstance(msg, dict) and msg.get("role") == "user":
            return str(msg.get("content", ""))
        if not isinstance(msg, (AIMessage, ToolMessage, SystemMessage)) and hasattr(
            msg, "content"
        ):
            return str(msg.content)
    return ""


def classify_intent_node(state: State) -> dict:
    """LangGraph router node classifying user intent before tool execution."""
    latest_text = _extract_latest_human_text(state.get("messages", []))
    classification = classify_user_intent(latest_text)
    return {"intent": classification.intent}


def chatbot(state: State, config) -> dict:
    """Main LangGraph assistant node grounded in bot_id-scoped RAG and order tools."""
    configurable = (config or {}).get("configurable", {})
    thread_id = state.get("thread_id") or configurable.get("thread_id", "")
    bot_id = state.get("bot_id", "")
    restaurant_name = state.get("restaurant_name", "the restaurant")
    intent = state.get("intent", "INQUIRY")

    system_prompt = f"""You are Pearson, a warm, concise AI WhatsApp restaurant assistant for {restaurant_name}.

GROUNDING & RAG RULES:
- Always query the restaurant's menu and policy knowledge base (using `display_menu`, `vector_search_menu`, or `suggest_items_from_menu`) before quoting dishes, prices, availability, hours, or policies.
- Never invent dishes, prices, or policies that are not in the retrieved knowledge base.
- Respect item availability flags (`[AVAILABLE]` vs `[UNAVAILABLE / OUT OF STOCK]`): do not accept orders for out-of-stock dishes.

CLASSIFIED USER INTENT: {intent}
- If INQUIRY: Answer menu, dietary, pricing, recommendation, or policy questions accurately using the RAG tools.
- If CREATE_ORDER: Collect items, quantities, order type (dine-in, takeaway, or delivery), and special requests. Calculate the exact total from retrieved menu prices, summarize the order clearly, and ask the customer to confirm BEFORE calling `take_order(confirmed=True)`. Only call `take_order(confirmed=True)` after customer confirmation!
- If ORDER_STATUS: Call `get_order_status` immediately to report real order progress.
- If CANCEL_ORDER: Confirm cancellation intent and call `cancel_order(confirmed=True)` to cancel active orders.

RESPONSE STYLE:
- Keep WhatsApp replies clear, friendly, and concise.
- Never expose internal IDs like bot_id, sender_jid, or thread_id (internal thread={thread_id}, bot_id={bot_id}).
"""

    lc_messages: list = [SystemMessage(content=system_prompt)]
    for msg in state.get("messages", []):
        lc_messages.append(msg)

    ai_message = model("", lc_messages)
    return {"messages": [ai_message]}
