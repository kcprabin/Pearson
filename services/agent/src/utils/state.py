from __future__ import annotations

from langchain_core.messages import HumanMessage

from ..contracts import UserIntent
from ..graph.graph import get_compiled_graph


def llminvoke(
    thread_id: str,
    message: str,
    restaurant_id: int | None = None,
    *,
    bot_id: str | None = None,
    restaurant_name: str | None = None,
    sender_jid: str | None = None,
    customer_name: str | None = None,
) -> dict:
    """Invoke the LangGraph state machine with tenant & sender context."""
    config = {
        "configurable": {
            "thread_id": thread_id,
        }
    }
    input_state: dict = {
        "messages": [HumanMessage(content=message)],
        "thread_id": thread_id,
    }
    if bot_id is not None:
        input_state["bot_id"] = str(bot_id)
    elif restaurant_id is not None:
        input_state["bot_id"] = str(restaurant_id)

    if restaurant_id is not None:
        input_state["restaurant_id"] = int(restaurant_id)
    if restaurant_name is not None:
        input_state["restaurant_name"] = restaurant_name
    if sender_jid is not None:
        input_state["sender_jid"] = sender_jid
    if customer_name is not None:
        input_state["customer_name"] = customer_name

    response = get_compiled_graph().invoke(input_state, config=config)
    messages = response.get("messages", [])
    reply = ""
    if messages:
        last_msg = messages[-1]
        reply = getattr(last_msg, "content", str(last_msg))

    intent: UserIntent = response.get("intent", "INQUIRY")
    return {
        "reply": reply,
        "intent": intent,
        "order_code": response.get("last_order_code"),
    }
