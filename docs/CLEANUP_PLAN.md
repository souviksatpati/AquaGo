# AquaGo Cleanup Plan

This plan documents every file and dependency identified for removal or archiving during the restructure into `frontend/` and `backend/`, based on `knip`, `depcheck`, and repository-wide text searches.

---

## Group A: Generated & Junk Files (Delete Directly)

| Path | Reason |
| :--- | :--- |
| `dist/`, `frontend/dist/`, `backend/dist/` | Generated build artifacts (gitignored) |
| `test-results/` | Generated Playwright test output and screenshots |
| `scratch/` | Empty temporary scratch folder at repo root |
| `uploads/` | Empty root `uploads/` folder (active uploads live in `backend/uploads/products/`) |
| `dom.html` | Captured DOM dump from QA debugging |
| `capture_clean_pages.cjs`, `capture_home.cjs`, `recapture.cjs`, `scratch_audit.cjs` | One-off QA screenshot/audit scripts at repo root |
| `*.png` at repo root (20 files: `clean_*.png`, `desktop_*.png`, `mobile_*.png`, `pixel9_full_verified.png`, `screenshot.png`) | Temporary QA verification screenshots |

---

## Group B: Unused Code (Move to `_cleanup_trash/` in Batches)

### Frontend Unused Components (`knip` + text search: 0 imports)
- `frontend/src/components/auth/AuthSplitLayout.tsx`
- `frontend/src/components/auth/ContinueWithGoogleButton.tsx`
- `frontend/src/components/Footer.tsx`
- `frontend/src/components/Modal.tsx`
- `frontend/src/components/Navbar.tsx`
- `frontend/src/components/NotificationBell.tsx`
- `frontend/src/components/PageHero.tsx`
- `frontend/src/components/PlanCard.tsx`
- `frontend/src/components/QuantityControl.tsx`
- `frontend/src/components/ServiceCard.tsx`
- `frontend/src/components/SizeSelector.tsx`
- `frontend/src/components/TestimonialCard.tsx`

### Frontend Unused Legacy Pages (`knip` + `App.tsx` route check: 0 routes/imports)
- `frontend/src/pages/BillsPage.tsx`
- `frontend/src/pages/HomePage.tsx`
- `frontend/src/pages/OrderPage.tsx`
- `frontend/src/pages/PaymentPage.tsx`
- `frontend/src/pages/QROrderPage.tsx`
- `frontend/src/pages/SubscriptionPage.tsx`
- `frontend/src/pages/admin/AdminAuditPage.tsx`
- `frontend/src/pages/admin/AdminCustomersPage.tsx`
- `frontend/src/pages/admin/AdminReportsPage.tsx`

### Frontend Unused Legacy Data & `localStorage` Services (only imported by unused pages above)
- `frontend/src/data/plans.ts`
- `frontend/src/data/products.ts`
- `frontend/src/data/seed.ts`
- `frontend/src/data/services.ts`
- `frontend/src/data/testimonials.ts`
- `frontend/src/services/index.ts`
- `frontend/src/services/localStorageServices.ts`
- `frontend/src/services/types.ts`
- `frontend/src/services/utils.ts`

### Backend Unused Files (`knip` + text search: 0 imports)
- `backend/src/middleware/rateLimit.ts` (superseded by `express-rate-limit` in `authRoutes.ts`)
- `backend/src/services/orderEvents.ts` (unused EventEmitter)
- `backend/src/services/payment/paymentProvider.ts` (duplicate unused file; active provider is `backend/src/services/paymentProvider.ts`)

---

## Group C: Unused Assets (Move to `_cleanup_trash/` in Batches)

| Path | Reason |
| :--- | :--- |
| `image/lander.png` | Unreferenced 2.2 MB hero mockup image |
| `frontend/public/lander.png` | Unreferenced 2.2 MB duplicate of `lander.png` |
| `frontend/public/favicon.svg` | Unreferenced (`index.html` uses `/vite.svg`) |
| `frontend/public/icons.svg` | Unreferenced Vite template icon sprite |
| `frontend/public/images/products/20l-jar.svg` | Unreferenced (`media.ts` uses inline SVG fallback and `/uploads/products/`) |
| `frontend/public/images/products/cold-water-jar.svg` | Unreferenced |
| `frontend/public/images/products/default.svg` | Unreferenced |
| `frontend/src/assets/lander.png` | Unreferenced |
| `frontend/src/assets/react.svg` | Unreferenced Vite template logo |
| `frontend/src/assets/vite.svg` | Unreferenced duplicate (`index.html` uses `public/vite.svg`) |

---

## Group D: Unused npm Dependencies (`depcheck` + text search: 0 imports)

- **Frontend (`frontend/package.json`)**:
  - `@react-oauth/google` (`dependencies`)
  - `puppeteer-core` (`devDependencies`)
- **Backend (`backend/package.json`)**:
  - `@types/bcryptjs` (`devDependencies` — `bcryptjs` v3 includes its own TypeScript declarations)
