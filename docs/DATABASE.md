# AquaGo 💧 Database Architecture & Operations Guide (PostgreSQL + Prisma)

AquaGo uses a hosted **PostgreSQL** database managed through **Prisma ORM**. The backend (`aquago-server/`) implements a repository pattern that allows seamless switching between PostgreSQL and JSON file storage via the `DB_DRIVER` environment variable.

---

## 🗄️ Database Tables & Data Dictionary

| Model / Table | Purpose & Contents |
| :--- | :--- |
| **`User`** | Primary account credentials, passwords (hashed with bcrypt), roles (`customer`, `partner`, `admin`), phone numbers, and profile status. |
| **`PartnerProfile`** | Delivery driver logistics details: operational area, vehicle type & plate number, driver license, approval status (`pending`, `approved`, `rejected`, `suspended`), rating, cash collected, and van inventory. |
| **`Address`** | Multiple delivery addresses per customer (`Home`, `Office`, etc.) with default selection. |
| **`Product`** | Water catalog items (20L Commercial RO, 10L Compact, 5L Table-Top) with prices and jar deposit amounts. |
| **`StockInventory`** | Central warehouse stock buckets (`filledWarehouse`, `emptyWarehouse`, `inTransit`, `damaged`) and low-stock alert thresholds. Stock is guarded against negative values. |
| **`StockMovement`** | Immutable transaction log of every stock change: factory refills, van load issues, empty jar collections, damage/loss entries, and returns. |
| **`Order`** | Doorstep orders with delivery address, area, 2-hour slot, items, payment mode/status, assigned delivery partner, and a secure **4-digit Delivery Verification Code**. |
| **`OrderItem`** | Line items of each order with product reference, quantity, unit price, and subtotal. |
| **`OrderTimeline`** | Chronological audit trail of order milestones (`Placed` → `Confirmed` → `Assigned` → `Picked Up` → `Out for Delivery` → `Delivered` / `Failed`). |
| **`Subscription`** | Recurring deliveries for subscribers (daily, alternate, or weekly schedules) with automatic savings. |
| **`Bill`** | Customer bills, payment receipts, due dates, and payment settlement records. |
| **`Setting`** | Live operational settings: business info, service hours, delivery zones, commission rates, COD toggle, and delivery code requirement. |
| **`Notification`** | Real-time in-app notifications targeted by role (`admin`, `partner`, `customer`, `all`) or recipient ID. |
| **`DeliverySlot`** | Operational 2-hour delivery windows with capacity caps and booking counters. |
| **`PartnerRating`** | Post-delivery 1–5 star reviews and customer feedback. Automatically recalculates partner average score. |
| **`AuditLog`** | Immutable compliance trail of sensitive admin actions (`STOCK_ADJUSTED`, `PARTNER_APPROVED`, etc.) with before vs after JSON deltas. |

---

## ⚙️ Environment Configuration & Driver Toggle

In `aquago-server/.env`:
```env
# Database Driver Selection: "postgres" (default) or "json"
DB_DRIVER=postgres

# PostgreSQL Connection String (Keep secret; NEVER commit to git)
DATABASE_URL="postgresql://username:password@hostname:5432/aquago?sslmode=require"
```

> [!IMPORTANT]
> **Security Notice**: `DATABASE_URL` contains database credentials and must **NEVER** be committed to Git, shared publicly, or embedded in frontend code. Keep it strictly inside `.env` (which is gitignored). Use `.env.example` with placeholder strings only.

---

## 🛠️ CLI Commands & Workflow

All database operations are available as npm scripts in `aquago-server/package.json` (and proxied from the root `package.json`):

### 1. Run Database Migrations in Development
Applies new schema changes from `prisma/schema.prisma` and creates a versioned migration file:
```bash
npm run db:migrate
# or in aquago-server:
npx prisma migrate dev
```

### 2. Generate Prisma Client
Regenerates the typed TypeScript Prisma client after schema changes:
```bash
npm run db:generate
# or in aquago-server:
npx prisma generate
```

### 3. Seed Sample Data (Idempotent / Upsert-safe)
Seeds the admin account (from `ADMIN_EMAIL` and `ADMIN_PASSWORD`), 5 sample customers, 4 approved partners, 2 pending partners, 3 products, inventory buckets, and 20 sample orders. Safe to run multiple times:
```bash
npm run db:seed
# or in aquago-server:
npx tsx src/seed/seed.ts
```

### 4. Import Existing JSON Data to PostgreSQL (One-time)
Transfers all data from legacy `aquago-server/data/*.json` files into PostgreSQL tables:
```bash
npm run db:import-json --prefix aquago-server
```

### 5. Inspect Data with Prisma Studio (Visual GUI)
Opens a web-based GUI in your browser to view, search, and edit database rows:
```bash
npm run db:studio
# or in aquago-server:
npx prisma studio
```
Prisma Studio opens at: [http://localhost:5555](http://localhost:5555)

### 6. Reset Database (Development Only)
Drops the database, creates fresh tables, and reapplies all migrations:
```bash
npm run db:reset
# or in aquago-server:
npx prisma migrate reset
```

### 7. Deploy Migrations to Production
In CI/CD or production environments, apply existing migration files without prompting:
```bash
npx prisma migrate deploy
```

---

## 🔒 Concurrency & Transaction Safety

AquaGo uses PostgreSQL transactions (`prisma.$transaction`) for all critical state changes:
1. **Stock Movements**: Inventory bucket adjustments and `StockMovement` logs run inside the same atomic transaction. If stock would drop below zero, the transaction rolls back immediately.
2. **Order Assignment (First-Accept-Wins)**: When multiple delivery partners try to claim an available order simultaneously, database transaction checks prevent duplicate assignments.
3. **Delivery Verification**: Marking an order delivered verifies the 4-digit code, adjusts fleet inventory, collects empty jars, and issues the invoice atomically.
