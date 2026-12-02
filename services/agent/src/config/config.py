from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langchain_core.messages import AIMessage

from ..contracts import IntentClassification
from ..tools import Tools

for parent in Path(__file__).resolve().parents:
    env_file = parent / ".env"
    if env_file.exists():
        load_dotenv(dotenv_path=env_file, override=False)
        break
else:
    load_dotenv(override=False)

_DEFAULT_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
_base_llm_cache: dict = {}
_tool_llm_cache: dict = {}


def _require_google_api_key() -> str:
    key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
    if not key:
        raise ValueError("GOOGLE_API_KEY environment variable is not set.")
    return key


def _get_base_llm(model_name: str):
    if model_name not in _base_llm_cache:
        _base_llm_cache[model_name] = init_chat_model(
            model_name,
            model_provider="google_genai",
            api_key=_require_google_api_key(),
        )
    return _base_llm_cache[model_name]


def _get_llm_with_tools(model_name: str):
    if model_name not in _tool_llm_cache:
        _tool_llm_cache[model_name] = _get_base_llm(model_name).bind_tools(Tools)
    return _tool_llm_cache[model_name]


def classify_intent_heuristic(text: str) -> IntentClassification:
    """Fast deterministic intent classifier used as fallback and pre-check."""
    lower = (text or "").strip().lower()
    if any(
        kw in lower
        for kw in (
            "cancel my order",
            "cancel order",
            "cancel the order",
            "abort order",
        )
    ):
        return IntentClassification(
            intent="CANCEL_ORDER",
            confidence=0.9,
            reasoning="Explicit cancellation keywords detected.",
        )

    if any(
        kw in lower
        for kw in (
            "order status",
            "where is my order",
            "track order",
            "track my order",
            "is my order ready",
            "status of my order",
        )
    ):
        return IntentClassification(
            intent="ORDER_STATUS",
            confidence=0.9,
            reasoning="Order status inquiry keywords detected.",
        )

    if any(
        kw in lower
        for kw in (
            "place order",
            "order ",
            "i want to order",
            "i'd like to order",
            "confirm order",
            "yes confirm",
            "confirm my order",
            "checkout",
            "add to order",
        )
    ):
        return IntentClassification(
            intent="CREATE_ORDER",
            confidence=0.8,
            reasoning="Ordering/confirmation keywords detected.",
        )

    return IntentClassification(
        intent="INQUIRY",
        confidence=0.75,
        reasoning="Default menu/policy/general inquiry.",
    )


def classify_user_intent(
    latest_text: str,
    model_name: str = _DEFAULT_MODEL,
) -> IntentClassification:
    """Classify customer intent into INQUIRY, CREATE_ORDER, ORDER_STATUS, or CANCEL_ORDER."""
    heuristic = classify_intent_heuristic(latest_text)
    if not (os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")):
        return heuristic

    try:
        classifier = _get_base_llm(model_name).with_structured_output(
            IntentClassification
        )
        result = classifier.invoke(
            [
                {
                    "role": "system",
                    "content": (
                        "Classify the restaurant customer's WhatsApp message into exactly one intent: "
                        "INQUIRY (menu, prices, ingredients, dietary questions, hours, policies, greetings), "
                        "CREATE_ORDER (ordering dishes, modifying an unplaced order, confirming an order), "
                        "ORDER_STATUS (checking existing order progress/ETA), or "
                        "CANCEL_ORDER (cancelling a previously placed order)."
                    ),
                },
                {"role": "user", "content": latest_text},
            ]
        )
        if isinstance(result, IntentClassification):
            return result
    except Exception:
        pass

    return heuristic


def model(model_name: str, messages: list) -> AIMessage:
    """Call the tool-bound Gemini model and normalize string content."""
    if not model_name:
        model_name = _DEFAULT_MODEL

    llm_with_tools = _get_llm_with_tools(model_name)
    response: AIMessage = llm_with_tools.invoke(messages)

    if isinstance(response.content, list):
        parts = []
        for part in response.content:
            if isinstance(part, dict):
                parts.append(part.get("text", ""))
            else:
                parts.append(str(part))
        response = AIMessage(
            content=" ".join(parts).strip(),
            tool_calls=response.tool_calls,
            id=response.id,
        )

    return response
