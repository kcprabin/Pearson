from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
from psycopg_pool import ConnectionPool

from ..nodes.nodes import chatbot, classify_intent_node
from ..tools import Tools
from ..utils.types import State

for parent in Path(__file__).resolve().parents:
    env_file = parent / ".env"
    if env_file.exists():
        load_dotenv(dotenv_path=env_file, override=False)
        break
else:
    load_dotenv(override=False)

_compiled_graph = None
_pool: ConnectionPool | None = None


def build_graph(checkpointer=None):
    graph = StateGraph(State)
    graph.add_node("classify_intent", classify_intent_node)
    graph.add_node("chatbot", chatbot)
    graph.add_node("tools", ToolNode(Tools, name="tools"))

    graph.add_edge(START, "classify_intent")
    graph.add_edge("classify_intent", "chatbot")
    graph.add_conditional_edges(
        "chatbot",
        tools_condition,
        {
            "tools": "tools",
            END: END,
        },
    )
    graph.add_edge("tools", "chatbot")
    return graph.compile(checkpointer=checkpointer)


def get_compiled_graph():
    global _compiled_graph, _pool
    if _compiled_graph is not None:
        return _compiled_graph

    database_url = os.getenv("DATABASE_URL")
    if database_url and os.getenv("DISABLE_PG_CHECKPOINTER") != "true":
        try:
            with PostgresSaver.from_conn_string(database_url) as setup_checkpointer:
                setup_checkpointer.setup()
            _pool = ConnectionPool(conninfo=database_url, max_size=20)
            checkpointer = PostgresSaver(_pool)
            _compiled_graph = build_graph(checkpointer=checkpointer)
            return _compiled_graph
        except Exception as exc:
            print(
                f"Postgres checkpointer unavailable ({exc}); falling back to MemorySaver."
            )

    _compiled_graph = build_graph(checkpointer=MemorySaver())
    return _compiled_graph
