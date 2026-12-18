# AquaGo 💧 – Water Delivery Monorepo (4 Portals + Backend)

AquaGo is a mobile-first drinking water delivery platform built with **React 19 + TypeScript + Vite** (`frontend/`) and **Node.js + Express + TypeScript + Prisma + PostgreSQL (Neon)** (`backend/`).

---

## 🏗️ Architecture & Four Role-Separated Portals

The application uses a single unified login at [`/login`](http://localhost:5173/login) (`?role=customer|dealer|partner|admin`) with independent per-role sessions in `localStorage` and HTTP-only refresh cookies.

### 1. 💧 Customer Portal (`/portal/*`)
- **Login / Sign Up**: `/login?role=customer`
- **Features**: Mobile-first ordering, interactive delivery location & map pin picker, duplicate-address merging, live order tracking, 4-digit Delivery Verification Code, printable bills, and profile management.

### 2. 🏢 Dealer Portal (`/dealer/*`)
- **Login / Sign Up**: `/login?role=dealer`
- **Lifecycle**: Sign up with business & contact details → `PENDING` (waiting for owner approval; rejected dealers see the reason and can re-apply) → `APPROVED`.
- **Features**: Wholesale dealer pricing, bulk ordering, automatic partner assignment, printable bills, and saved delivery addresses.

### 3. 🛵 Delivery Partner Portal (`/partner/*`)
- **Login / Sign Up**: `/login?role=partner`
- **Lifecycle**: Sign up (full name, mobile, email, home address, optional GPS pin) → `PENDING` (waiting screen with automatic 10-second approval polling; rejected partners see the reason and can re-apply) → `APPROVED`.
- **Features**: Online/offline availability toggle, assigned order details (customer or dealer business name, contact mobile, directions), status updates (`Accepted` → `Out for Delivery` → `Delivered`), and profile management.

### 4. 🛡️ Owner Console (`/admin/*`)
- **Login**: `/login?role=admin` (Owner credentials configured via environment variables / seeded into PostgreSQL).
- **Features**: Operations Overview with IST date-range filters & print view, Orders & manual assignment, Inventory & Stock movements, Products & Pricing (with database-backed WebP image storage), Dealer Pricing, Dealer & Partner Fleet approvals (Approve / Reject with reason / Suspend / Reactivate), Payments & Bills, and Site Settings.

---

## 🚀 Running the Project

### Install All Dependencies
```bash
npm run install:all
```

### Start Both Frontend and Backend Concurrently
```bash
npm run dev
```
- **Frontend**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000/api/v1](http://localhost:5000/api/v1)

### Run Automated Tests
- **Backend Vitest suite** (runs against the isolated `test` PostgreSQL schema):
  ```bash
  cd backend && npm test
  ```
- **Frontend Playwright mobile-first E2E & contrast tests**:
  ```bash
  cd frontend && npx playwright test
  ```

### Build Monorepo (Typecheck + Bundling)
```bash
npm run build
```
Compiles both frontend (`tsc -b && vite build`) and backend (`tsc`).

---

## 🗄️ Database & Deployment (Neon PostgreSQL + Render)

AquaGo uses **Neon PostgreSQL** with Prisma ORM (`DATABASE_URL` pooled for runtime, `DIRECT_URL` direct for migrations) and stores product photos in PostgreSQL (`ProductImage`) for ephemeral cloud hosts.

- Deployment guide: [docs/DEPLOY_RENDER.md](docs/DEPLOY_RENDER.md)
- Blueprint config: [render.yaml](render.yaml)

Quick Database Scripts (run inside `backend/`):
```bash
npm run db:check     # Verify Neon database connectivity
npx prisma generate  # Generate Prisma client
npx prisma migrate deploy # Apply migrations safely without data loss
```
