# Trackora — Multi-Tenant Courier Tracking SaaS Platform

Trackora is a full-stack multi-tenant Courier Tracking SaaS platform built with **PostgreSQL, Express.js, Next.js (App Router), and Node.js (TypeScript)** using **Prisma ORM**.

---

## Architecture Overview

- **Multi-Tenant Data Isolation**: Every tenant-scoped table (`users`, `hubs`, `agents`, `shipments`, `shipment_events`, `notification_logs`, `audit_logs`) carries a `tenantId` foreign key with compound indexes. Middleware (`requireTenantScope` + `resolveTenantId`) enforces tenant boundaries on all authenticated API calls.
- **Role-Based Access Control (RBAC)**:
  - `SUPER_ADMIN`: Platform-wide tenant management, subscription plans, and audit logs (`/admin`).
  - `TENANT_ADMIN`: Courier company operations — shipments, sorting hubs, delivery agents, route optimization, QR labels, and analytics (`/dashboard`).
  - `DELIVERY_AGENT`: Mobile-friendly dispatch console — assigned shipments, 1-tap status transitions, live GPS ping, and Proof of Delivery (POD) upload (`/agent`).
  - `CUSTOMER` / Public: Real-time tracking by Tracking ID (`/track/[trackingId]`) backed by Server-Sent Events (SSE).
- **7-State Shipment Lifecycle**:
  `CREATED` → `PICKED_UP` → `AT_SORTING_FACILITY` → `IN_TRANSIT` → `OUT_FOR_DELIVERY` → `DELIVERED` / `FAILED_RETRY_RETURNED`.
  Every state change appends a `ShipmentEvent` record, writes an `AuditLog`, and triggers email/SMS notification logs.
- **Security**: JWT Bearer authentication, `bcryptjs` password hashing, `helmet` security headers, CORS, `express-rate-limit`, Zod request validation, and `multer` MIME/size-validated POD uploads.

---

## Implemented Advanced Enhancements

1. **Real-Time GPS Tracking & Live SSE Stream**: Delivery agents ping coordinates via `PATCH /api/agents/me/location`; the public tracking page subscribes to `GET /api/track/:tracking_id/stream` (Server-Sent Events) for live status and GPS updates.
2. **Hub-to-Hub Route Optimization & ETA Prediction**: Dijkstra shortest-path routing (`src/utils/routing.ts`) over tenant hubs using Haversine coordinates, automatically calculating total distance and estimated delivery hours.
3. **Barcode / QR Code Generation & Lookup**: Each shipment generates a QR payload (`GET /api/shipments/:id/qr`) renderable in the Courier Console, paired with quick tracking lookup in the Agent Portal.
4. **Mobile-Friendly Delivery Agent Interface**: Responsive `/agent` portal with 1-tap status updates, geolocation GPS ping, and Proof of Delivery upload.
5. **Redis Caching**: `ioredis` caching for public tracking (`/api/track/:tracking_id`) and analytics (`/api/analytics/overview`) via `REDIS_URL`, with automatic in-memory TTL fallback when `REDIS_URL` is unset.

---

## Setup Instructions

### Option A: One-Command Docker Compose (Recommended)
```bash
docker compose up --build
# In another terminal, seed demo data:
docker compose exec backend npx tsx prisma/seed.ts
```

### Option B: Manual Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET in .env
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Demo Accounts (Seeded, Password: `Password123!`)
| Role | Email | Portal |
| :--- | :--- | :--- |
| Platform Super Admin | `superadmin@trackora.io` | `/admin` |
| Courier Company Admin | `admin@swiftline.io` | `/dashboard` |
| Delivery Agent | `agent@swiftline.io` | `/agent` |
| Public Tracking Demo | `TRK-DEMO-1001` | `/track/TRK-DEMO-1001` |

---

## API Documentation
Import `docs/Trackora.postman_collection.json` into Postman for ready-to-run requests covering Auth, Super Admin, Hubs, Agents, Shipments, POD Uploads, Public Tracking, and Analytics.
