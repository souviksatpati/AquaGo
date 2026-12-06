# AquaGo 💧 – Water Delivery Monorepo (3 Portals + Backend)

AquaGo is a full-featured, production-ready drinking water delivery platform built with **React 19 + TypeScript + Vite** (`frontend/`) and **Node.js + Express + TypeScript** (`backend/`).

---

## 🏗️ Architecture & Three Strictly Separated Portals

The application enforces strict role isolation with independent browser sessions (`ago_session_customer`, `ago_session_partner`, `ago_session_admin`) stored in `localStorage`. You can run all three roles concurrently in separate tabs of the same browser!

### 1. 💧 Customer Portal (`/portal/*`)
- **Login / Register**: [`/login/customer`](http://localhost:5173/login/customer) & [`/register/customer`](http://localhost:5173/register/customer)
- **Features**: Place jar orders (20L, 10L, 5L), live order status tracker, 4-digit Delivery Verification Code display, subscriptions (daily/alternate/weekly), bills ledger, and profile management.

### 2. 🛵 Delivery Partner Portal (`/partner/*`)
- **Login / Apply**: [`/login/partner`](http://localhost:5173/login/partner) & [`/register/partner`](http://localhost:5173/register/partner)
- **Lifecycle**: Signup → Status is `pending` (waiting screen) → Admin review → Status `approved`.
- **Features**: Mobile-first dispatch UI, online/offline availability switch, Accept available nearby orders, change order status (`Picked Up` → `Out for Delivery`), enter the customer's **4-digit Delivery Code** and count of empty jars collected to complete delivery, record delivery issues, van inventory tracking (filled vs empty jars), and daily commission earnings with cash-in-hand counter.

### 3. 🛡️ Operations Admin Console (`/admin/*`)
- **Login**: [`/login/admin`](http://localhost:5173/login/admin)
- **Features**: Live metrics, order dispatch and assignment, customer directory, **Partner Applications Review** (Approve / Reject with reason / Suspend / Reactivate), and **Warehouse Stock Control** (`/admin/stock`: stock cannot go below zero, issue stock to partner van, receive empties, record damaged jars, full audit movements log).

---

## 🔑 Demo Credentials (No Pre-filled Inputs)

Input fields start blank by default. If `VITE_DEMO_MODE=true` is set in `.env`, demo hints appear on the auth cards:

| Role | Portal URL | Email | Password | Status / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | [`/login/admin`](http://localhost:5173/login/admin) | `admin@aquago.in` | `admin` | Full operations access |
| **Approved Partner** | [`/login/partner`](http://localhost:5173/login/partner) | `sujoy@aquago.in` | `partner123` | Approved driver with active van |
| **Pending Partner** | [`/login/partner`](http://localhost:5173/login/partner) | `bikash@aquago.in` | `partner123` | Shows Application Under Review screen |
| **Customer** | [`/login/customer`](http://localhost:5173/login/customer) | `customer@aquago.in` | `user123` | Sarenga resident with order history |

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

### Run Automated Backend Tests
```bash
npm test
```
Runs Vitest tests verifying role isolation, partner lifecycle guards, delivery code verification, and stock integrity.

### Build Monorepo (Typecheck + Bundling)
```bash
npm run build
```
Compiles both frontend (`tsc -b && vite build`) and backend (`tsc`).

---

## 🗄️ Database Management (PostgreSQL + Prisma)

AquaGo uses PostgreSQL with Prisma ORM. For detailed documentation, model definitions, and deployment guides, see [docs/DATABASE.md](docs/DATABASE.md).

Quick Database Scripts:
```bash
npm run db:migrate   # Run migrations in development (prisma migrate dev)
npm run db:generate  # Generate Prisma client
npm run db:seed      # Seed admin, customers, partners, inventory, and sample orders
npm run db:studio    # Open visual Prisma Studio dashboard at http://localhost:5555
npm run db:reset     # Reset dev database
```
