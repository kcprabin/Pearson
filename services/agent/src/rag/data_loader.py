from __future__ import annotations

import os
import tempfile
from collections import defaultdict
from pathlib import Path
from typing import Optional

from langchain_core.documents import Document
from langchain_docling import DoclingLoader
from langchain_docling.loader import ExportType
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)
from pydantic import BaseModel, Field

from ..contracts import KnowledgeUpdatedEvent
from .embending import (
    delete_vectors_by_metadata,
    get_vector_store,
    upsert_structured_knowledge_documents,
)

BINARY_DOCLING_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
TEXT_EXTENSIONS = {".txt", ".md", ".csv", ".json"}
SUPPORTED_EXTENSIONS = BINARY_DOCLING_EXTENSIONS | TEXT_EXTENSIONS


class UploadedFileInput(BaseModel):
    file: bytes = Field(..., min_length=1, description="Raw file bytes.")
    name: str = Field(..., min_length=1, description="Original filename with extension.")
    size: int = Field(..., gt=0, description="File size in bytes.")
    restaurant_id: int = Field(..., gt=0, description="Restaurant ID for RAG filtering.")
    bot_id: str = Field(..., min_length=1, description="Bot ID for strict tenant scoping.")
    document_id: Optional[str | int] = Field(
        None, description="Database document ID for targeted updates/deletes."
    )


def load_documents(uploaded: UploadedFileInput) -> list[Document]:
    ext = Path(uploaded.name).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file format '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}."
        )

    if ext in TEXT_EXTENSIONS:
        text = uploaded.file.decode("utf-8", errors="replace").strip()
        if not text:
            raise ValueError("Uploaded text file contains no readable text.")
        metadata = {
            "source": uploaded.name,
            "restaurant_id": uploaded.restaurant_id,
            "bot_id": str(uploaded.bot_id),
        }
        if uploaded.document_id is not None:
            metadata["document_id"] = str(uploaded.document_id)
        return [Document(page_content=text, metadata=metadata)]

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp_file:
            tmp_file.write(uploaded.file)
            tmp_path = tmp_file.name

        documents: list[Document] = []
        try:
            loader = DoclingLoader(
                file_path=tmp_path,
                export_type=ExportType.MARKDOWN,
            )
            documents = [
                doc for doc in loader.load() if doc.page_content and doc.page_content.strip()
            ]
        except Exception:
            documents = []

        if not documents and ext == ".pdf":
            from pypdf import PdfReader

            reader = PdfReader(tmp_path)
            extracted_pages = [
                (page.extract_text() or "").strip() for page in reader.pages
            ]
            combined = "\n\n".join(p for p in extracted_pages if p)
            if not combined:
                from rapidocr_onnxruntime import RapidOCR

                ocr = RapidOCR()
                ocr_lines: list[str] = []
                for page in reader.pages:
                    for image_file in getattr(page, "images", []):
                        result, _ = ocr(image_file.data)
                        if result:
                            ocr_lines.extend(
                                str(item[1]).strip()
                                for item in result
                                if len(item) >= 2 and str(item[1]).strip()
                            )
                combined = "\n".join(ocr_lines)
            if combined:
                documents = [Document(page_content=combined, metadata={})]

        if not documents and ext in {".jpg", ".jpeg", ".png"}:
            from rapidocr_onnxruntime import RapidOCR

            ocr = RapidOCR()
            result, _ = ocr(tmp_path)
            if result:
                lines = [
                    str(item[1]).strip()
                    for item in result
                    if len(item) >= 2 and str(item[1]).strip()
                ]
                combined = "\n".join(lines)
                if combined:
                    documents = [Document(page_content=combined, metadata={})]

        if not documents:
            raise ValueError(
                f"No readable text could be extracted from '{uploaded.name}'."
            )

        for doc in documents:
            doc.metadata["source"] = uploaded.name
            doc.metadata["restaurant_id"] = uploaded.restaurant_id
            doc.metadata["bot_id"] = str(uploaded.bot_id)
            if uploaded.document_id is not None:
                doc.metadata["document_id"] = str(uploaded.document_id)

        return documents

    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


def split_documents(documents: list[Document]) -> list[Document]:
    if not documents:
        raise ValueError("No documents provided for splitting.")

    markdown_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=[
            ("#", "section"),
            ("##", "category"),
            ("###", "subcategory"),
        ],
        strip_headers=False,
    )

    header_chunks: list[Document] = []
    for doc in documents:
        splits = markdown_splitter.split_text(doc.page_content)
        if not splits:
            header_chunks.append(doc)
            continue
        for split in splits:
            merged_meta = dict(doc.metadata)
            merged_meta.update(split.metadata)
            split.metadata = merged_meta
            header_chunks.append(split)

    recursive_splitter = RecursiveCharacterTextSplitter(
        separators=["\n\n", "\n", " ", ""],
        chunk_size=1000,
        chunk_overlap=150,
        length_function=len,
    )
    chunks = recursive_splitter.split_documents(header_chunks)

    if not chunks:
        raise ValueError("No text could be extracted from the uploaded file.")
    return chunks


def load_and_chunk_pipeline(uploaded: UploadedFileInput) -> list[Document]:
    documents = load_documents(uploaded)
    return split_documents(documents)


def build_structured_knowledge_documents(
    event: KnowledgeUpdatedEvent,
) -> list[Document]:
    """Convert structured menu items and policies into pgvector-ready chunks."""
    base_meta = {
        "bot_id": str(event.bot_id),
        "restaurant_id": int(event.restaurant_id),
        "restaurant_name": event.restaurant_name,
        "source": "structured_catalog",
    }

    docs: list[Document] = []

    if event.policies.strip():
        policy_doc = Document(
            page_content=(
                f"# {event.restaurant_name} — Policies, Hours & FAQ\n\n"
                f"{event.policies.strip()}"
            ),
            metadata={**base_meta, "doc_type": "policy"},
        )
        docs.extend(split_documents([policy_doc]))

    if event.menu_items:
        grouped: dict[str, list] = defaultdict(list)
        for item in event.menu_items:
            grouped[item.category or "Menu"].append(item)

        for category, items in grouped.items():
            lines = [f"# {event.restaurant_name} Menu — {category}", ""]
            for item in items:
                availability = "AVAILABLE" if item.available else "UNAVAILABLE / OUT OF STOCK"
                desc = f" — {item.description}" if item.description else ""
                lines.append(
                    f"- **{item.name}** (${item.price:.2f}) [{availability}]{desc}"
                )
            menu_doc = Document(
                page_content="\n".join(lines),
                metadata={**base_meta, "doc_type": "menu", "category": category},
            )
            docs.extend(split_documents([menu_doc]))

    return docs


def sync_structured_knowledge(event: KnowledgeUpdatedEvent) -> int:
    docs = build_structured_knowledge_documents(event)
    return upsert_structured_knowledge_documents(event.bot_id, docs)


def ingest_uploaded_file(
    uploaded: UploadedFileInput,
    *,
    restaurant_name: str,
    owner_name: str,
) -> int:
    chunks = load_and_chunk_pipeline(uploaded)
    for chunk in chunks:
        chunk.metadata["restaurant_name"] = restaurant_name
        chunk.metadata["owner_name"] = owner_name
        chunk.metadata["bot_id"] = str(uploaded.bot_id)
        chunk.metadata["restaurant_id"] = int(uploaded.restaurant_id)
        if uploaded.document_id is not None:
            chunk.metadata["document_id"] = str(uploaded.document_id)

    if uploaded.document_id is not None:
        delete_vectors_by_metadata(
            str(uploaded.bot_id),
            document_id=str(uploaded.document_id),
        )

    get_vector_store().add_documents(chunks)
    return len(chunks)
