from typing import Annotated

from langgraph.graph.message import add_messages
from typing_extensions import NotRequired, TypedDict

from ..contracts import UserIntent


class State(TypedDict):
    """State shared across LangGraph nodes and injected into tools."""

    messages: Annotated[list, add_messages]
    bot_id: NotRequired[str]
    restaurant_id: NotRequired[int]
    restaurant_name: NotRequired[str]
    sender_jid: NotRequired[str]
    customer_name: NotRequired[str]
    thread_id: NotRequired[str]
    intent: NotRequired[UserIntent]
    last_order_code: NotRequired[str]
