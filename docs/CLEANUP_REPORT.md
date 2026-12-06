# AquaGo Restructure & Cleanup Report

## 1. Final Folder Structure

```text
aqua-go/
├── frontend/                  # React 19 + TypeScript + Vite app (aquago-frontend)
│   ├── public/
│   │   └── vite.svg
│   ├── src/
│   ├── tests/e2e/
│   ├── .env                   # Untracked local env
│   ├── .env.example
│   ├── .oxlintrc.json
│   ├── index.html             # Vite entry HTML (required)
│   ├── package.json
│   ├── package-lock.json
│   ├── playwright.config.ts
│   ├── tsconfig.json
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   └── vite.config.ts
├── backend/                   # Node.js + Express + Prisma API (aquago-backend)
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   ├── uploads/products/      # Product photos + .gitkeep (gitignored)
│   ├── .env                   # Untracked local env
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   └── vitest.config.ts
├── docs/
│   ├── CLEANUP_PLAN.md
│   ├── CLEANUP_REPORT.md
│   └── DATABASE.md
├── _cleanup_trash/            # Archived unused code & assets (gitignored)
├── .gitignore
├── package.json               # Root monorepo scripts (concurrently)
├── package-lock.json
└── README.md
```

---

## 2. Deleted Directly (Group A — Generated & Junk Files)

- Build outputs: `dist/`, `frontend/dist/`, `backend/dist/`
- Test artifacts: `test-results/` (11 files including Playwright failure screenshots)
- Empty temp folders: `scratch/`, root `uploads/`
- QA debug files: `dom.html`, `capture_clean_pages.cjs`, `capture_home.cjs`, `recapture.cjs`, `scratch_audit.cjs`
- Root QA screenshots: 20 `.png` files (`clean_*.png`, `desktop_*.png`, `mobile_*.png`, `pixel9_full_verified.png`, `screenshot.png`)

---

## 3. Moved to `_cleanup_trash/` (Groups B & C — 43 files, 6,848,200 bytes / ~6.53 MB)

### Unused Frontend Code (30 files, 121,951 bytes)
- Components (12 files): `AuthSplitLayout.tsx` (6,760 B), `ContinueWithGoogleButton.tsx` (2,998 B), `Footer.tsx` (2,016 B), `Modal.tsx` (1,251 B), `Navbar.tsx` (2,416 B), `NotificationBell.tsx` (5,689 B), `PageHero.tsx` (304 B), `PlanCard.tsx` (976 B), `QuantityControl.tsx` (915 B), `ServiceCard.tsx` (481 B), `SizeSelector.tsx` (672 B), `TestimonialCard.tsx` (594 B)
- Legacy Pages (9 files): `BillsPage.tsx` (5,626 B), `HomePage.tsx` (4,974 B), `OrderPage.tsx` (7,313 B), `PaymentPage.tsx` (9,841 B), `QROrderPage.tsx` (9,637 B), `SubscriptionPage.tsx` (3,562 B), `AdminAuditPage.tsx` (11,066 B), `AdminCustomersPage.tsx` (6,196 B), `AdminReportsPage.tsx` (14,621 B)
- Legacy Data & Services (9 files): `data/plans.ts` (3,092 B), `data/products.ts` (266 B), `data/seed.ts` (6,133 B), `data/services.ts` (1,863 B), `data/testimonials.ts` (758 B), `services/index.ts` (1,131 B), `services/localStorageServices.ts` (13,943 B), `services/types.ts` (3,004 B), `services/utils.ts` (1,350 B)

### Unused Backend Code (3 files, 8,257 bytes)
- `backend/src/middleware/rateLimit.ts` (1,873 B)
- `backend/src/services/orderEvents.ts` (977 B)
- `backend/src/services/payment/paymentProvider.ts` (5,407 B)

### Unused Assets (10 files, 6,717,992 bytes)
- `image/lander.png` (2,226,862 B)
- `frontend/public/lander.png` (2,226,862 B)
- `frontend/src/assets/lander.png` (2,226,862 B)
- `frontend/public/favicon.svg` (9,522 B)
- `frontend/public/icons.svg` (5,031 B)
- `frontend/public/images/products/20l-jar.svg` (1,031 B)
- `frontend/public/images/products/cold-water-jar.svg` (1,128 B)
- `frontend/public/images/products/default.svg` (362 B)
- `frontend/src/assets/react.svg` (4,126 B)
- `frontend/src/assets/vite.svg` (8,709 B)

### Original Plain Website Files (Step 5)
- Root `index.html` was Vite's required entry HTML and was moved to `frontend/index.html`.
- Root `style.css` and `script.js` were not present in the repository.

---

## 4. Removed npm Dependencies (Group D)

- **Frontend (`frontend/package.json`)**: `@react-oauth/google` (unused dependency), `puppeteer-core` (unused devDependency)
- **Backend (`backend/package.json`)**: `@types/bcryptjs` (unused devDependency; `bcryptjs` v3 bundles its own types)

---

## 5. Baseline vs. After Verification

| Check | Baseline (Step 0) | After Cleanup (Step 6) |
| :--- | :--- | :--- |
| `npm run install:all` | Passed | Passed |
| `npm run db:generate` (`prisma generate`) | Passed | Passed |
| Frontend build (`tsc -b && vite build`) | Passed (2,193 modules) | Passed (2,193 modules) |
| Backend build (`tsc`) | Passed | Passed |
| Backend tests (`vitest run`) | 6 passed, 12 failed (18 total, live DB) | 8 passed, 10 failed (18 total, live DB) |
| Smoke test (`npm run dev` + Playwright) | N/A | Passed: `/health` 200, product photo 200 (25,006 B), `/`, `/login`, `/login/customer`, `/login/dealer`, `/login/partner`, `/login/admin` rendered with `0` console errors and `0` 404s |

---

## 6. Commands to Run the Project

```bash
# Install dependencies across root, frontend, and backend
npm run install:all

# Start both frontend (http://localhost:5173) and backend (http://localhost:5000)
npm run dev

# Build both frontend and backend
npm run build

# Run backend tests
npm test

# Database helpers (forwarded to backend)
npm run db:studio
npm run seed
```

---

## 7. How to Undo Everything

If you ever want to restore the exact state before this restructure:

```bash
git checkout pre-restructure
```
