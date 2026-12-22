# Trackora — Multi-Tenant Courier Tracking SaaS Platform

Trackora is a full-stack, multi-tenant Courier Tracking SaaS platform built with **PostgreSQL (Neon), Express.js, Next.js (App Router), and Node.js (TypeScript)** using **Prisma ORM** and **Redis**.

- **Git Repository**: https://github.com/hemantjawale/Trackora
- **Live Frontend**: https://trackora-gcai.onrender.com
- **Live Backend API**: https://trackora-backend-1p5p.onrender.com
- **API Documentation (Postman)**: [Trackora.postman_collection.json](docs/Trackora.postman_collection.json)

---

## Architecture Overview

```mermaid
flowchart LR
  User["Customers, Agents & Admins\n(Next.js 16 Frontend)"] -->|HTTPS / REST + SSE| API["Express 5 API Server\n(Helmet, CORS, Rate Limit, Zod, JWT RBAC)"]

  API --> DB[("Neon PostgreSQL\n(Prisma ORM, tenantId Isolation)")]
  API --> Cache[("Upstash Redis\n(HybridCache + Memory Fallback)")]
  API --> Storage["Local / Disk Storage\n(Multer POD Uploads & QR Labels)"]

  API --> Brevo["Brevo Transactional Email API\n(Status Alerts & Reset OTP)"]
  API --> Groq["Groq AI API\n(Context-Aware Tracking Assistant)"]
  User --> OSM["OpenStreetMap / Nominatim\n(Interactive Leaflet Pin & Geocoding)"]
```

### Core Architectural Highlights
- **Multi-Tenant Data Isolation**: Every tenant-scoped table (`users`, `hubs`, `agents`, `shipments`, `shipment_events`, `notification_logs`, `audit_logs`) is isolated via `tenantId` foreign keys, compound indexes, and `requireTenantScope` / `resolveTenantId` middleware ([auth.ts](backend/src/middleware/auth.ts), [tenantScope.ts](backend/src/utils/tenantScope.ts)).
- **Role-Based Access Control (RBAC)**:
  - `SUPER_ADMIN` (`/admin`): Manage courier tenants, subscription plans (INR `₹`), and paginated/filterable security audit logs.
  - `TENANT_ADMIN` (`/dashboard`): Operations console for shipments, sorting hubs, delivery agents, route optimization, printable QR labels, and analytics.
  - `DELIVERY_AGENT` (`/agent`, `/agent/scan`): Mobile-ready dispatch portal, rear-camera QR parcel scanner, live GPS ping, and Proof of Delivery (POD) upload.
  - `CUSTOMER` (`/my-shipments`, `/track/[trackingId]`): Real-time package tracking with live SSE updates and shipment history.
- **Strict Shipment Lifecycle State Machine** ([shipmentTransitions.ts](backend/src/utils/shipmentTransitions.ts)):
  `CREATED` → `PICKED_UP` → `AT_SORTING_FACILITY` → `IN_TRANSIT` *(supports `AT_SORTING_FACILITY` loops)* → `OUT_FOR_DELIVERY` → `DELIVERED` *(or `FAILED` → `RETRY` → `OUT_FOR_DELIVERY` / `RETURNED`)*, plus post-delivery `DELIVERED` → `RETURNED`.

---

## Deliverables

| Requirement | Status | Delivered Artifact / File |
| :--- | :--- | :--- |
| **1. Git Repository** | Delivered | https://github.com/hemantjawale/Trackora |
| **2. Setup Instructions** | Delivered | [README.md](README.md) (Local, Docker, & Render) |
| **3. Architecture Overview** | Delivered | System diagram & multi-tenant design above + [schema.prisma](backend/prisma/schema.prisma) |
| **4. API Documentation (Postman)** | Delivered | [Trackora.postman_collection.json](docs/Trackora.postman_collection.json) |
| **5. Advanced Enhancements (5 Implemented)** | Delivered | Listed below |
| **6. Security Controls (All 5 Mandatory)** | Delivered | JWT ([jwt.ts](backend/src/utils/jwt.ts)), Zod ([validate.ts](backend/src/middleware/validate.ts)), Rate Limiting ([app.ts](backend/src/app.ts)), Multer POD ([upload.ts](backend/src/middleware/upload.ts)), Audit Logs ([audit.ts](backend/src/utils/audit.ts)) |
| **7. Automated Tests** | Delivered | 9 unit & HTTP integration tests ([core.test.ts](backend/tests/core.test.ts)) |
| **8. Deployed Link** | Delivered | https://trackora-gcai.onrender.com |

---

## Implemented Advanced Enhancements

1. **Real-Time GPS Tracking & Live SSE Stream**: Agents push coordinates via `PATCH /api/agents/me/location`; `/track/[trackingId]` subscribes to `GET /api/track/:tracking_id/stream` (Server-Sent Events). For privacy, live courier GPS is exposed only while a parcel is `OUT_FOR_DELIVERY` ([tracking.routes.ts](backend/src/modules/tracking/tracking.routes.ts)).
2. **Hub-to-Hub Route Optimization & ETA Prediction**: Dijkstra shortest-path routing over tenant hubs using Haversine coordinates ([routing.ts](backend/src/utils/routing.ts)).
3. **QR Code Labels & Camera Parcel Scanner**: Generates QR labels encoding public tracking URLs (`GET /api/shipments/:id/qr`) with printable labels on `/dashboard` and a client-only `html5-qrcode` rear-camera scanner on `/agent/scan` ([parcel-qr-scanner.tsx](frontend/components/parcel-qr-scanner.tsx)) paired with tenant-scoped lookup (`GET /api/shipments/lookup/:trackingId`).
4. **Mobile-Friendly Delivery Agent Interface**: Responsive `/agent` and `/agent/scan` views with 1-tap valid next-status actions, auto-closing camera scanner, GPS ping, and Delivered-guarded POD upload.
5. **Context-Aware AI Tracking Assistant**: Floating **Ask Trackora AI** widget ([ai-chat-widget.tsx](frontend/components/ai-chat-widget.tsx)) backed by `POST /api/ai/chat` ([ai.routes.ts](backend/src/modules/ai/ai.routes.ts)), grounded on live shipment status, hubs, and event history.

---

## Third-Party Integrations

| Service | Purpose | Configuration |
| :--- | :--- | :--- |
| **Neon PostgreSQL** | Managed serverless PostgreSQL database | `DATABASE_URL` |
| **Upstash Redis** | Caching for `/api/track/:tracking_id` & `/api/analytics/overview` (with in-memory TTL fallback) | `REDIS_URL` |
| **Brevo (Transactional Email API)** | Shipment status email notifications & 6-digit OTP for `/forgot-password` | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` |
| **Groq API** | Ultra-fast LLM inference (`llama-3.3-70b-versatile`) for Trackora AI chatbot | `GROQ_API_KEY`, `GROQ_MODEL` |
| **OpenStreetMap & Nominatim** | Interactive Leaflet click-to-pin map & reverse geocoding for addresses | Public OSM tiles & Nominatim API |

---

## Setup Instructions

### Option A: One-Command Docker Compose
```bash
docker compose up --build
# Seed demo data:
docker compose exec backend npx tsx prisma/seed.ts
```

### Option B: Manual Local Setup

#### 1. Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Fill DATABASE_URL, JWT_SECRET, CORS_ORIGIN, and optional REDIS_URL / BREVO_* / GROQ_API_KEY
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

#### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:5000
npm run dev
```

Open `http://localhost:3000`.

### Seeded Demo Accounts (Password: `Password123!`)
| Role | Email | Portal |
| :--- | :--- | :--- |
| Platform Super Admin | `superadmin@trackora.io` | `/admin` |
| Courier Company Admin | `admin@swiftline.io` | `/dashboard` |
| Delivery Agent | `agent@swiftline.io` | `/agent` |
| Customer | `customer@trackora.io` | `/my-shipments` |
| Public Tracking Demo | `TRK-DEMO-1001` | `/track/TRK-DEMO-1001` |

---

## Verification Commands
```bash
# Backend
cd backend
npm test       # 9/9 unit & integration tests
npm run lint
npm run typecheck
npm run build

# Frontend
cd frontend
npm run lint
npm run build
```
