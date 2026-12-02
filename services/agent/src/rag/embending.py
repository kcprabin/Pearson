from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv
from langchain_core.documents import Document
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_postgres import PGVector
from langchain_postgres.vectorstores import DistanceStrategy
from sqlalchemy import delete

for parent in Path(__file__).resolve().parents:
    env_file = parent / ".env"
    if env_file.exists():
        load_dotenv(dotenv_path=env_file, override=False)
        break
else:
    load_dotenv(override=False)

COLLECTION_NAME = "restaurant_menus"

_embeddings_instance: GoogleGenerativeAIEmbeddings | None = None
_vector_store_instance: PGVector | None = None


def _resolve_psycopg_database_url() -> str:
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise ValueError("DATABASE_URL is not set in the environment variables.")

    if database_url.startswith("postgres://"):
        return database_url.replace("postgres://", "postgresql+psycopg://", 1)
    if database_url.startswith("postgresql://"):
        return database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return database_url


def get_embeddings() -> GoogleGenerativeAIEmbeddings:
    global _embeddings_instance
    if _embeddings_instance is None:
        google_api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
        if not google_api_key:
            raise ValueError(
                "GOOGLE_API_KEY (or GEMINI_API_KEY) is not set in the environment variables."
            )
        _embeddings_instance = GoogleGenerativeAIEmbeddings(
            model="gemini-embedding-001",
            google_api_key=google_api_key,
            output_dimensionality=768,
        )
    return _embeddings_instance


def get_vector_store() -> PGVector:
    global _vector_store_instance
    if _vector_store_instance is None:
        _vector_store_instance = PGVector(
            embeddings=get_embeddings(),
            collection_name=COLLECTION_NAME,
            connection=_resolve_psycopg_database_url(),
            distance_strategy=DistanceStrategy.COSINE,
            use_jsonb=True,
            create_extension=True,
        )
    return _vector_store_instance


class _LazyVectorStoreProxy:
    """Delays PGVector & Gemini embedding client creation until first actual access."""

    def __getattr__(self, item: str):
        return getattr(get_vector_store(), item)


vector_store = _LazyVectorStoreProxy()


def delete_vectors_by_metadata(
    bot_id: str,
    *,
    source: str | None = None,
    document_id: str | int | None = None,
) -> int:
    store = get_vector_store()
    EmbeddingStore = store.EmbeddingStore
    CollectionStore = store.CollectionStore

    with store._make_sync_session() as session:
        collection_subq = (
            session.query(CollectionStore.uuid)
            .filter(CollectionStore.name == store.collection_name)
            .scalar_subquery()
        )
        stmt = (
            delete(EmbeddingStore)
            .where(EmbeddingStore.collection_id == collection_subq)
            .where(EmbeddingStore.cmetadata["bot_id"].astext == str(bot_id))
        )
        if source is not None:
            stmt = stmt.where(
                EmbeddingStore.cmetadata["source"].astext == str(source)
            )
        if document_id is not None:
            stmt = stmt.where(
                EmbeddingStore.cmetadata["document_id"].astext == str(document_id)
            )
        result = session.execute(stmt)
        session.commit()
        return int(result.rowcount or 0)


def upsert_structured_knowledge_documents(
    bot_id: str,
    documents: list[Document],
) -> int:
    delete_vectors_by_metadata(bot_id, source="structured_catalog")
    if not documents:
        return 0
    store = get_vector_store()
    store.add_documents(documents)
    return len(documents)
