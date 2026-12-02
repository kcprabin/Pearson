from __future__ import annotations

from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from ..contracts import (
    AgentMessageResponse,
    IncomingWhatsAppMessageRequest,
    KnowledgeUpdatedEvent,
)
from ..rag import (
    SUPPORTED_EXTENSIONS,
    UploadedFileInput,
    delete_vectors_by_metadata,
    ingest_uploaded_file,
    sync_structured_knowledge,
)
from ..utils import llminvoke

router = APIRouter()

MAGIC_SIGNATURES = {
    ".pdf": b"%PDF",
    ".jpg": b"\xff\xd8\xff",
    ".jpeg": b"\xff\xd8\xff",
    ".png": b"\x89PNG\r\n\x1a\n",
}


class AdminChatBotRequest(BaseModel):
    thread_id: str = Field(..., min_length=1)
    restaurant_id: int = Field(..., gt=0)
    bot_id: Optional[str] = None
    message: Optional[str] = None
    restaurant_name: Optional[str] = Field(None, alias="restaurantName")
    owner_name: Optional[str] = Field(None, alias="ownerName")

    model_config = {"populate_by_name": True}


class ConsumerChatBotRequest(BaseModel):
    restaurant_id: int = Field(..., gt=0)
    bot_id: Optional[str] = None
    sender_jid: Optional[str] = Field(None, alias="senderJid")
    owner_phone_number: Optional[str] = Field(None, alias="ownerPhoneNumber")
    customer_name: Optional[str] = Field(None, alias="customerName")
    restaurant_name: Optional[str] = Field(None, alias="restaurantName")
    thread_id: Optional[str] = None
    message: Optional[str] = None

    model_config = {"populate_by_name": True}


@router.post("/agent/message", response_model=AgentMessageResponse)
async def handle_whatsapp_message(payload: IncomingWhatsAppMessageRequest):
    """Primary LangGraph routing endpoint for incoming Baileys WhatsApp messages."""
    thread_id = payload.thread_id or f"{payload.bot_id}:{payload.sender_jid}"
    try:
        result = llminvoke(
            thread_id=thread_id,
            message=payload.message,
            restaurant_id=payload.restaurant_id,
            bot_id=payload.bot_id,
            restaurant_name=payload.restaurant_name,
            sender_jid=payload.sender_jid,
            customer_name=payload.customer_name,
        )
        reply = result.get("reply") or ""
        return AgentMessageResponse(
            reply=reply,
            message=reply,
            intent=result.get("intent", "INQUIRY"),
            bot_id=payload.bot_id,
            senderJid=payload.sender_jid,
            thread_id=thread_id,
            order_code=result.get("order_code"),
        )
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"LangGraph agent unavailable: {error}",
        ) from error


@router.post("/admin-chat-bot")
async def admin_chat_bot(payload: AdminChatBotRequest):
    """Handles admin welcome and ongoing admin chat turns."""
    restaurant_name = payload.restaurant_name or "your restaurant"
    owner_name = payload.owner_name or "Admin"
    bot_id = payload.bot_id or str(payload.restaurant_id)

    prompt = payload.message or (
        f"Warmly welcome {owner_name} to Pearson for {restaurant_name}, and remind them "
        f"they can manage menu items, pricing, availability, and policies in the Admin Dashboard."
    )

    try:
        result = llminvoke(
            thread_id=payload.thread_id,
            message=prompt,
            restaurant_id=payload.restaurant_id,
            bot_id=bot_id,
            restaurant_name=restaurant_name,
        )
        return {
            "message": result.get("reply", ""),
            "reply": result.get("reply", ""),
            "intent": result.get("intent", "INQUIRY"),
            "thread_id": payload.thread_id,
        }
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"LLM unavailable for admin chat: {error}",
        ) from error


@router.post("/start-chat-bot")
async def consumer_chat_bot(payload: ConsumerChatBotRequest):
    """Backward-compatible customer chat endpoint supporting bot_id and senderJid."""
    if not payload.thread_id and not payload.sender_jid and not payload.owner_phone_number:
        raise HTTPException(
            status_code=400,
            detail="Either thread_id, senderJid, or ownerPhoneNumber is required.",
        )

    bot_id = payload.bot_id or str(payload.restaurant_id)
    sender_jid = payload.sender_jid or payload.thread_id or uuid4().hex
    thread_id = payload.thread_id or f"{bot_id}:{sender_jid}"
    prompt = payload.message or "Hello! Could you share your menu?"

    try:
        result = llminvoke(
            thread_id=thread_id,
            message=prompt,
            restaurant_id=payload.restaurant_id,
            bot_id=bot_id,
            restaurant_name=payload.restaurant_name,
            sender_jid=sender_jid,
            customer_name=payload.customer_name,
        )
        reply = result.get("reply", "")
        return {
            "reply": reply,
            "message": reply,
            "intent": result.get("intent", "INQUIRY"),
            "bot_id": bot_id,
            "senderJid": sender_jid,
            "thread_id": thread_id,
        }
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"LLM unavailable for customer chat: {error}",
        ) from error


@router.post("/rag/sync-knowledge")
async def sync_knowledge(payload: KnowledgeUpdatedEvent):
    """Upserts structured menu items and restaurant policies into pgvector scoped by bot_id."""
    try:
        chunks_indexed = sync_structured_knowledge(payload)
        return {
            "status": "ok",
            "bot_id": payload.bot_id,
            "restaurant_id": payload.restaurant_id,
            "chunks_indexed": chunks_indexed,
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve)) from ve
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to synchronize knowledge base: {error}",
        ) from error


async def _handle_file_ingest(
    *,
    bot_id: str,
    restaurant_id: int,
    restaurant_name: str,
    owner_name: str,
    file: UploadFile,
    document_id: Optional[int] = None,
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Uploaded file must have a filename.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    extension = Path(file.filename).suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file format '{extension}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}.",
        )

    expected_sig = MAGIC_SIGNATURES.get(extension)
    if expected_sig and not raw_bytes.startswith(expected_sig):
        raise HTTPException(
            status_code=415,
            detail="File content does not match the declared format signature.",
        )

    uploaded_doc = UploadedFileInput(
        file=raw_bytes,
        name=file.filename,
        size=len(raw_bytes),
        restaurant_id=restaurant_id,
        bot_id=bot_id,
        document_id=document_id,
    )

    try:
        chunks_indexed = ingest_uploaded_file(
            uploaded_doc,
            restaurant_name=restaurant_name,
            owner_name=owner_name,
        )
        return {
            "message": "Menu/knowledge document indexed successfully.",
            "bot_id": bot_id,
            "restaurant_id": restaurant_id,
            "document_id": document_id,
            "chunks_indexed": chunks_indexed,
        }
    except ValueError as ve:
        raise HTTPException(status_code=422, detail=str(ve)) from ve
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process uploaded document: {error}",
        ) from error


@router.post("/rag/ingest-file")
async def ingest_file_route(
    bot_id: str = Form(..., min_length=1),
    restaurant_id: int = Form(..., gt=0),
    restaurant_name: str = Form(..., alias="restaurantName"),
    owner_name: str = Form("Admin", alias="ownerName"),
    document_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
):
    return await _handle_file_ingest(
        bot_id=bot_id,
        restaurant_id=restaurant_id,
        restaurant_name=restaurant_name,
        owner_name=owner_name,
        document_id=document_id,
        file=file,
    )


@router.post("/uploadmenu")
async def upload_menu(
    restaurant_id: int = Form(..., gt=0),
    restaurant_name: str = Form(..., alias="restaurantName"),
    owner_name: str = Form("Admin", alias="ownerName"),
    bot_id: Optional[str] = Form(None),
    document_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
):
    return await _handle_file_ingest(
        bot_id=bot_id or str(restaurant_id),
        restaurant_id=restaurant_id,
        restaurant_name=restaurant_name,
        owner_name=owner_name,
        document_id=document_id,
        file=file,
    )


@router.delete("/rag/documents/{document_id}")
async def delete_document_vectors_route(
    document_id: int,
    bot_id: str = Query(..., min_length=1),
):
    try:
        deleted = delete_vectors_by_metadata(bot_id, document_id=document_id)
        return {
            "status": "ok",
            "bot_id": bot_id,
            "document_id": document_id,
            "deleted_chunks": deleted,
        }
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete document vectors: {error}",
        ) from error


@router.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok"}
