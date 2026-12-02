<div align="center">

# Pearson — AI-Powered WhatsApp Restaurant Order & Fulfillment Platform

**Turn any WhatsApp account into an autonomous AI ordering concierge, backed by an event-driven Kafka + SSE fulfillment dashboard and multi-tenant pgvector RAG.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![NestJS](https://img.shields.io/badge/NestJS-API_Gateway-E0234E?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-LangGraph_Agent-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_15-pgvector-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Apache Kafka](https://img.shields.io/badge/Apache_Kafka-3.7_KRaft-231F20?style=flat-square&logo=apachekafka&logoColor=white)](https://kafka.apache.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## Why Pearson Exists

Small and mid-sized restaurants increasingly receive orders and menu inquiries directly over WhatsApp, yet most either handle chats manually—leading to missed orders during rush hours, slow replies, and human transcription errors—or pay steep **15%–30% aggregator commissions** to third-party delivery apps that own their customer relationships.

Meanwhile, off-the-shelf restaurant chatbots rely on rigid keyword trees that break the moment a customer asks a natural question (*"Which curries are nut-free?"*, *"Swap fries for salad and add extra sauce"*), and require days of manual menu entry and webhook setup before taking a single order.

**Pearson exists to give any restaurant an autonomous, zero-commission WhatsApp ordering concierge and live kitchen dashboard in under two minutes**—requiring nothing more than scanning a QR code and dropping in an existing PDF or photo of their menu.

---

## What Problems It Solves

| Pain Point | How Pearson Solves It |
| --- | --- |
| **Missed & Delayed WhatsApp Orders** | A stateful **LangGraph** concierge responds 24/7 in natural language, remembers conversation context across turns, and validates structured orders directly into the kitchen queue. |
| **Painful Menu Digitization & Updates** | Upload any existing menu (`.pdf`, `.png`, `.jpg`, `.csv`, `.txt`, `.md`, `.json`)—including scanned or photographed paper menus—and **Docling + RapidOCR** automatically chunks and indexes items, prices, and ingredients into `pgvector`. |
| **Hallucinated Prices & Out-of-Stock Items** | Strict multi-tenant `pgvector` metadata scoping (`bot_id` / `restaurant_id`) and live dish stock toggles ensure the AI only quotes verified menu items and current availability. |
| **Kitchen Blind Spots & Polling Lag** | Order creation and kitchen transitions (`pending` → `preparing` → `ready` → `completed`) stream in real time over **Apache Kafka** and **Server-Sent Events (SSE)**—no page refreshes required. |
| **Complex Onboarding & Meta API Bottlenecks** | Scanning a single **Baileys** WhatsApp QR code auto-provisions the restaurant tenant, generates admin credentials, and delivers login details directly to the linked WhatsApp account. |
| **Disconnected Operational Insights** | An embedded **Admin AI Copilot** and **Customer Feedback** hub let owners query daily sales, inspect WhatsApp transcripts, and reply to low-rated orders from one workspace. |

---

## Overview

**Pearson** is a full-stack, multi-tenant restaurant automation platform built as a **Turborepo + pnpm** monorepo. Customers message a restaurant's WhatsApp number naturally—asking about ingredients, allergens, or placing orders—while a stateful **LangGraph** agent queries the restaurant's **pgvector** knowledge base, validates structured orders, and streams live fulfillment updates over **Apache Kafka** and **Server-Sent Events (SSE)** to a React + TypeScript operations dashboard.

### Demo Walkthrough

> End-to-end walkthrough: single-QR WhatsApp linking, zero-touch tenant provisioning, PDF/image menu RAG indexing, automated WhatsApp ordering, and live kitchen fulfillment.

[![Pearson End-to-End Demo](https://img.shields.io/badge/▶_Watch_Demo_Video-GitHub_Repository-10B981?style=for-the-badge)](./docs/demo.mp4)

---

## System Architecture

```mermaid
flowchart LR
    WA["Customer (WhatsApp)"] <-->|Baileys WebSocket| API["NestJS Core API (apps/api)"]
    API <-->|REST / Tool Calls| AGENT["FastAPI + LangGraph Agent (services/agent)"]
    AGENT <-->|Embeddings & Similarity Search| PGV[("PostgreSQL 15 + pgvector")]
    API <-->|Drizzle ORM| PGV
    API -->|order.created / knowledge.updated| KAFKA["Apache Kafka (KRaft)"]
    KAFKA -->|Consumer Sync| AGENT
    KAFKA -->|SSE Live Stream| WEB["React Fulfillment Dashboard (apps/web)"]
    API <-->|REST + Auth| WEB
```

### Key Engineering Highlights

- **Event-Driven Real-Time Fulfillment (`Kafka` + `SSE`)**: Order creation and status transitions (`pending` → `preparing` → `ready` → `completed`) publish events through Apache Kafka (`3.7.0` KRaft) and stream to the dashboard in real time via Server-Sent Events with automatic reconnect & sync.
- **Stateful LangGraph Agent + Multi-Tenant `pgvector` RAG**: Powered by Gemini embeddings (`gemini-embedding-001`, 768-dim) and `PGVector` with strict `bot_id` / `restaurant_id` metadata scoping, plus PostgreSQL checkpointing (`langgraph-checkpoint-postgres`) for persistent multi-turn conversations.
- **Resilient Multimodal Document Ingestion Pipeline**: Supports `.pdf`, `.png`, `.jpg`, `.jpeg`, `.csv`, `.txt`, `.md`, and `.json` uploads via **Docling**, with automatic fallbacks to **pypdf** (digital PDFs) and **RapidOCR** (`rapidocr-onnxruntime`, for photos and scanned image-only PDFs) before markdown-header & recursive chunking.
- **Zero-Touch WhatsApp Auto-Provisioning**: Scanning a single Baileys QR code automatically provisions the restaurant tenant in PostgreSQL, generates admin credentials, emits Kafka provisioning events, and delivers login details directly to the linked WhatsApp account.
- **SaaS-Grade Operations Dashboard ("Obsidian & Emerald" Theme)**:
  1. **Overview**: Live KPI strip (Active Orders, Today's Revenue, Avg. Prep Time, AI Resolution Rate), progressive order queue, and real-time WhatsApp & Kafka activity ticker.
  2. **Admin AI Copilot**: Conversational LangGraph assistant with Markdown/table rendering, quick prompt chips, session history, and active DB/RAG tool visibility.
  3. **Customer Feedback**: Sentiment breakdown bar, rating filters (`Needs Attention ≤ 3★`, `5★ Highlights`), WhatsApp transcript drawer, and inline WhatsApp reply.
  4. **Restaurant Settings**: General & operating hours, drag-and-drop RAG knowledge base & live dish stock toggles, Baileys QR/bot automation config, and admin password rotation.

---

## Monorepo Structure

| Service / Package | Path | Stack | Responsibility |
| --- | --- | --- | --- |
| **Core API & WhatsApp Gateway** | [`apps/api`](apps/api) | NestJS, Baileys, Drizzle ORM, KafkaJS | WhatsApp session lifecycle, tenant auto-provisioning, JWT/cookie auth, order & knowledge REST/SSE APIs |
| **Admin & Fulfillment Dashboard** | [`apps/web`](apps/web) | React 19, Vite, TypeScript, Tailwind CSS v4 | Light/Dark SaaS UI for live order fulfillment, AI Copilot, feedback management, and RAG settings |
| **AI Agent & RAG Engine** | [`services/agent`](services/agent) | Python 3.12, FastAPI, LangGraph, Docling, pgvector | Intent routing, tool-calling, multimodal document ingestion, and Kafka knowledge synchronization |
| **Shared Database Layer** | [`packages/database`](packages/database) | PostgreSQL 15, Drizzle ORM | Shared relational schemas, migrations, and multi-tenant persistence |

---

## Quick Start (Docker Compose)

### Prerequisites
- **Docker** & **Docker Compose**
- **curl**
- A valid **Google Gemini API Key** (`GOOGLE_API_KEY`)

### 1. Clone & Boot the Stack

```bash
git clone [https://github.com/kcprabin/Pearson.git](https://github.com/kcprabin/Pearson.git)
cd Pearson
chmod +x scripts/start.sh
./scripts/start.sh
```

> **Windows users:** Run the commands above inside **Git Bash** or **WSL**.

On first run, `scripts/start.sh`:
1. Creates persistent Docker volumes (`pearson_postgres_data`, `pearson_baileys_auth`) and initializes `.env` (prompting for `GOOGLE_API_KEY` if missing).
2. Builds and starts `postgres` (`pgvector:pg15`), `kafka` (`apache/kafka:3.7.0`), `agent`, `api`, and `web`.
3. Waits for health checks, runs Drizzle migrations, and displays the WhatsApp QR prompt.

### 2. Link WhatsApp & Log In
1. Scan the QR code in your terminal (or open `http://localhost:5173/setup`).
2. Check your **WhatsApp "Message Yourself"** chat (or terminal output) for your auto-generated admin username and temporary password.
3. Open `http://localhost:5173`, sign in, upload your menu under **Restaurant Settings → Menu & RAG Knowledge Base**, and start taking WhatsApp orders.

---

## Local Development & Testing

```bash
# Install workspace dependencies
pnpm install

# Build shared database package
pnpm --filter @Pearson/database build

# Run unit tests
pnpm --filter api test
pnpm --filter web test

# Type-check & production builds
pnpm --filter web exec tsc -b
pnpm --filter api build
pnpm --filter web build
```

---

## Core API Reference

| Domain | Method | Endpoint | Description |
| --- | --- | --- | --- |
| **Auth** | `POST` | `/auth/login` | Authenticate admin credentials and issue JWT/session cookie |
| **Auth** | `GET` | `/auth/profile` | Validate active session and return restaurant profile |
| **Auth** | `POST` | `/auth/change-password` | Rotate the auto-generated admin password |
| **Auth** | `POST` | `/auth/logout` | Clear session cookie and auth state |
| **WhatsApp** | `GET` | `/whatsapp/status` | Return `{ connected, registered }` Baileys session state |
| **WhatsApp** | `GET` | `/whatsapp/qr` | Fetch active QR payload for linking WhatsApp |
| **Orders & Hotel** | `GET` | `/hotel/getRestaurant/:restaurant_id` | Fetch restaurant profile and operating configuration |
| **Orders & Hotel** | `GET` | `/hotel/getOrders/:restaurant_id` | Retrieve restaurant order queue |
| **Orders & Hotel** | `POST` | `/hotel/updateOrderStatus/:order_id` | Transition order status (`pending` → `preparing` → `ready` → `completed`) |
| **Orders & Hotel** | `POST` | `/hotel/sendMessage/:thread_id` | Forward Admin Copilot prompts to the LangGraph agent |
| **Knowledge & RAG** | `POST` | `/knowledge/documents/upload` | Upload PDF/image/text menu docs for `pgvector` indexing |
| **Agent Service** | `POST` | `/rag/ingest-file` | FastAPI endpoint that extracts, chunks, and embeds documents into `pgvector` |

---

<div align="center">
Built by <a href="https://github.com/kcprabin">Prabin K.C.</a>
</div>