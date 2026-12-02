# Pearson — AI-Powered WhatsApp Restaurant Order & Fulfillment System

Pearson is an event-driven, self-hosted restaurant ordering and operations platform that turns a standard WhatsApp account into an automated AI ordering assistant paired with a real-time fulfillment dashboard.

---

## Demo Video

> **Watch the full end-to-end walkthrough** (Single-QR setup, auto-provisioning, knowledge base updates, automated WhatsApp ordering, and live dashboard fulfillment):

[![Pearson End-to-End Demo](https://img.shields.io/badge/▶_Watch_Demo_Video-GitHub_Repository-2ea44f?style=for-the-badge)](./docs/demo.mp4)

<!-- 
  TIP FOR GITHUB:
  1. Place your screen recording in `docs/demo.mp4` (or drag-and-drop the `.mp4` directly into the GitHub README web editor to generate a native inline player URL).
  2. Replace the link above with the generated `https://github.com/user-attachments/assets/...` URL so GitHub renders an embedded video player directly on the page.
-->

---

## System Architecture

```text
Customer (WhatsApp)
       │
       ▼
Baileys WhatsApp Client (apps/api)
       │  (forwards message + bot_id)
       ▼
LangGraph + RAG Agent (services/agent) ◄──► Pinecone / Vector Knowledge Base
       │  (intent classification & tool calls)
       ▼
Apache Kafka Event Bus
       │  (order.created, bot.provisioned, status updates)
       ▼
NestJS Core API (apps/api) ◄──► PostgreSQL + Drizzle ORM
       │  (REST + SSE real-time stream)
       ▼
React Fulfillment Dashboard (apps/web)
       │
       ▼
Core ComponentsService / PackagePathStackResponsibilityCore API & WhatsApp Gatewayapps/apiNestJS, Baileys, Drizzle ORM, KafkaWhatsApp session management, auto-provisioning, JWT auth, order & restaurant REST/SSE APIsFulfillment Dashboardapps/webReact, Vite, TypeScriptAdmin login, knowledge base & menu management, real-time order board, customer feedbackAI Agent & RAG Engineservices/agentPython, LangGraph, FastAPI, PydanticNatural language menu Q&A, intent routing, and structured order creationDatabase Layerpackages/databasePostgreSQL, Drizzle ORMShared schemas, migrations, and multi-tenant restaurant/order persistenceHow It Works (End-to-End Flow)Automated Environment & Container Boot (scripts/start.sh)Verifies docker and curl, provisions persistent Docker volumes (pearson_postgres_data, pearson_baileys_auth), and initializes .env (prompting interactively for GOOGLE_API_KEY and PINECONE_API_KEY if missing).Starts postgres, kafka, agent, api, and web via Docker Compose, waits for service health checks, and applies Drizzle database migrations (pnpm run db:migrate).One-Time WhatsApp Link & Auto-Provisioningstart.sh polls GET /whatsapp/status. If a session is already registered in pearson_baileys_auth, it reconnects silently without prompting for a QR code.On first boot, it prints a single QR scan prompt in the terminal (and serves the QR at http://localhost:5173/setup via GET /whatsapp/qr).Once scanned, BaileysService triggers AuthService.provisionForBot(), creating the restaurant tenant, generating a unique username and temporary password, emitting Kafka provisioning events, and sending the login credentials directly to the linked WhatsApp account as a self-message.Admin Login & Knowledge Base SetupAdmins sign in at http://localhost:5173 using the generated credentials (POST /auth/login).Updating restaurant details, menu items, and policies (POST /hotel/update-restro/:thread_id) syncs the knowledge base used by the AI agent.Automated Customer Ordering & Real-Time FulfillmentIncoming WhatsApp messages are routed to the Python LangGraph agent (AGENT_URL/agent/message), which answers menu inquiries and dispatches validated orders (POST /hotel/order/:restaurantId).Orders persist in PostgreSQL, publish events over Kafka, and stream live to the React dashboard via Server-Sent Events (SSE) for status updates (POST /hotel/updateOrderStatus/:order_id).Quick StartPrerequisitesDocker & Docker ComposecurlValid Google Gemini API Key and Pinecone API KeyLaunch the StackBashgit clone [https://github.com/kcprabin/Pearson.git](https://github.com/kcprabin/Pearson.git)

for windows (PowerShell):
use git bash or WSL to run the following commands:
cd Pearson
chmod +x scripts/start.sh
./scripts/start.sh

for Mac/Linux:
cd Pearson
chmod +x scripts/start.sh
./scripts/start.sh
Enter your GOOGLE_API_KEY  when prompted on first run.Scan the WhatsApp QR code displayed in the terminal (or open http://localhost:5173/setup).Check your WhatsApp Message Yourself chat (or terminal output) for your auto-generated dashboard username and password.Open http://localhost:5173, log in, and configure your restaurant menu/knowledge base.API ReferenceAuthentication (/auth)MethodEndpointAuthDescriptionPOST/auth/loginPublicAuthenticates admin credentials and sets session cookie/tokenGET/auth/profileCookie / BearerValidates active session and returns restaurant profilePOST/auth/logoutCookie / BearerClears session cookie and local auth statePOST/auth/change-passwordJWT GuardUpdates the temporary auto-generated passwordWhatsApp Gateway (/whatsapp)MethodEndpointDescriptionGET/whatsapp/statusReturns { connected, registered } session statusGET/whatsapp/qrReturns the active QR code payload for initial linkingRestaurant, Orders & Agent (/hotel)MethodEndpointDescriptionGET/hotel/getRestaurant/:restaurant_idFetch restaurant profile and configurationPOST/hotel/update-restro/:thread_idUpdate restaurant details and knowledge base contextPOST/hotel/sendMessage/:thread_idForward dashboard chat messages to the LangGraph agentPOST/hotel/order/:restaurantIdCreate a new customer orderGET/hotel/getOrders/:restaurant_idRetrieve restaurant ordersPOST/hotel/updateOrderStatus/:order_idUpdate order fulfillment statusPOST/hotel/feedback/:restaurant_idSubmit customer feedbackGET/hotel/getFeedback/:restaurant_idList customer feedback for the restaurantDevelopment & TestingBash# Install workspace dependencies
pnpm install

# Build shared database package
pnpm --filter @Pearson/database build

# Run API & Web unit tests
pnpm --filter api test
pnpm --filter web test

# Production builds
pnpm --filter api build
pnpm --filter web build