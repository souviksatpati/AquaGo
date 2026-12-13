# AquaGo Phase 0: Baseline Inspection & Read-Only Database Findings

## 1. Baseline Build & Test Results

### Monorepo Build (`npm run build`)
- **Frontend (`tsc -b && vite build`)**: **PASSED** (1.86s, 2193 modules transformed).
- **Backend (`tsc`)**: **PASSED** (0 errors).

### Backend Tests (`npm test` -> `vitest run`)
- **Result**: **FAILED** (2 test files failed: 7 passed, 11 failed out of 18 tests).
- **Root causes observed**:
  1. `src/tests/foundation.test.ts` (2 passed, 9 failed):
     - `beforeAll` cleanup threw `Foreign key constraint violated on the constraint: Bill_customerId_fkey` when deleting old test users.
     - Subsequent user creation failed with `Unique constraint failed on the fields: (phone)`, causing `401` on authenticated endpoints.
  2. `src/tests/prompt1_backend.test.ts` (5 passed, 2 failed):
     - `Dealer workflow` failed with `Transaction API error: Transaction already closed` at `src/services/orderService.ts:267` (`tx.bill.create`) due to interactive transaction timeout against remote Postgres (`db.prisma.io:5432`).
     - `IST reporting date range boundaries` failed (`expected 0 to be greater than or equal to 1`) as a consequence of the failed dealer order above.
  3. **Important**: Both test suites currently run against the real `DATABASE_URL` in `backend/.env` instead of an isolated test schema/database.

---

## 2. Architecture, Routes & Styles Baseline

### Frontend Routes (`frontend/src/App.tsx`)
- **Public**: `/` (`LandingPage` inside `PublicLayout`)
- **Auth**: `/login` (`RoleChooserPage`), `/auth` -> `/login`, `/login/customer`, `/register/customer`, `/login/dealer`, `/register/dealer`, `/login/partner`, `/register/partner`, `/login/admin`, `/admin/login`, `/forgot-password`, `/reset-password`, `/auth/google/success`
- **Customer Portal (`/portal`)**: `/portal`, `/portal/bills`, `/portal/profile`
- **Dealer Portal (`/dealer`)**: `/dealer`, `/dealer/bills`, `/dealer/profile`
- **Delivery Partner Portal (`/partner`)**: `/partner`, `/partner/profile`
- **Owner/Admin Portal (`/admin`)**: `/admin`, `/admin/orders`, `/admin/stock`, `/admin/products`, `/admin/dealer-prices`, `/admin/dealers`, `/admin/partners`, `/admin/bills`, `/admin/settings`

### Styles & Design Tokens
Three separate CSS files define conflicting `:root` variables:
1. `frontend/src/index.css` — Vite template defaults (`--accent: #aa3bff`, `18px` root font).
2. `frontend/src/App.css` — Original AquaGo theme (`--primary: #165798`, `--bg: #f0f6ff`, ~10,937 lines).
3. `frontend/src/styles/prompt2.css` — Mobile-first additions (`--primary: #0284c7`, `--bg: #f8fafc`, ~1,586 lines).

Native form elements (`button`, `input`, `select`, `textarea`, `table`, etc.) lack a unified global base layer, causing unstyled browser-default buttons (e.g. Refresh, Edit, Delete, Set Default) across portals.

---

## 3. Read-Only Database Findings

### a) Registered Dealers
Querying `DealerProfile` joined with `User` returned **1 dealer record**:
- **DealerProfile ID**: `cmxlxq3xu0007uezwm8mfpi5n`
- **User ID**: `DEAL-MXLXQ3XQ` (`role: DEALER`)
- **Business Name (`DealerProfile.businessName`)**: `"Gurepara rath traders"`
- **Contact Name (`DealerProfile.contactName` & `User.name`)**: `"Koushik Rath"`
- **Email**: `"koushikrath@email.com"`
- **Mobile**: `"7477384308"`
- **Business Address**: `"Near Damodor Mandir"`
- **GSTIN**: `null`
- **Status**: `"APPROVED"` (`rejectionReason: null`)

*Note*: No dealer with contact name `"Prashanta Chaudhary"` or business name `"Posikrot"` exists in the database at this time. Notice that `User.name` stores `contactName` (`"Koushik Rath"`) while `DealerProfile.businessName` stores `"Gurepara rath traders"`, which is relevant for Phase 5 (where UIs reading `user.name` instead of `dealerProfile.businessName` would miss or misdisplay the business name).

### b) Automated Test Records (Do Not Delete Yet)

#### Test Products (4 records)
| ID | Name | Size | Retail Price | Dealer Price | Active | Stock |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `cmx03ddm10004uey4zccer539` | `Test Retail Only mx03datn` | `1L` | ₹20 (`2000` paise) | `null` | `true` | `49` |
| `cmx03fwrd0004ue38gzuv9tzo` | `Test Retail Only mx03fsvs` | `1L` | ₹20 (`2000` paise) | `null` | `true` | `49` |
| `cmx03fvsf0002ue38qmop47ao` | `Test 20L Jar mx03fsvs` | `20L` | ₹50 (`5000` paise) | ₹34 (`3400` paise) | `true` | `88` |
| `cmx03dd3t0002uey44b6qoo7h` | `Test 20L Jar mx03datn` | `20L` | ₹50 (`5000` paise) | ₹32 (`3200` paise) | `false` | `98` |

*(For reference, the only real product is `cmwzb0kc40002ue5cfm1c61pm`: `Mineral water (Normal Temp)`, `20L`, ₹60.)*

#### Test Users (4 records)
| ID | Name | Email | Phone | Role |
| :--- | :--- | :--- | :--- | :--- |
| `CUST-MX03CEZ0` | `Test Customer` | `cust.mx03ccgr@example.com` | `9876543210` | `CUSTOMER` |
| `PART-MX03CG6D` | `Partner One` | `part1.mx03ccgr@example.com` | `9876543211` | `DELIVERY_PARTNER` |
| `PART-MX03CH77` | `Partner Two` | `part2.mx03ccgr@example.com` | `9876543212` | `DELIVERY_PARTNER` |
| `PART-MWZ9K9MR` | `Bikramjit Pal` | `new.partner.1795801022891@example.com` | `+91 98321 00099` | `DELIVERY_PARTNER` |

#### Orders Referencing Test Products
Out of 6 total orders in the database:
- **0 orders** consist *exclusively* of test products.
- **1 order** (`AGO-96311`, ID `cmx0htrq0001auef0zshsfne7`, customer `Souvik Satpati` / `souviksatpati07@gmail.com`, status `DELIVERED`) contains **1 real product** (`Mineral water (Normal Temp)`) **and all 4 test products** (`Test Retail Only mx03fsvs`, `Test 20L Jar mx03fsvs`, `Test Retail Only mx03datn`, `Test 20L Jar mx03datn`). Because `OrderItem.product` has `onDelete: Restrict`, deleting those 4 test products in Phase 8 will require handling or preserving `AGO-96311`'s real item carefully (or removing only the test `OrderItem`s if appropriate—to be documented in `docs/TEST_DATA_CLEANUP.md`).

### c) Duplicate Saved Addresses
Customer **Souvik Satpati** (`CUST-MWZATSH6`, `souviksatpati07@gmail.com`) has **2 duplicate saved addresses** (~4.5 meters apart):
1. `cmx01cf0a000auew849mto75v` (`isDefault: true`, `createdAt: 2026-11-28T06:34:46.138Z`)
   - `label`: `"Home"`, `houseFlat`: `"N 75"`, `area`: `"sarenga"`, `city`: `"Bankura"`, `pincode`: `"722150"`, `phone`: `"7319112197"`
   - Pin: `lat: 22.58436808192812, lng: 88.43048705024698`
2. `cmx0244b9001euew8nksgigbn` (`isDefault: false`, `createdAt: 2026-11-28T06:56:18.646Z`)
   - `label`: `"Home"`, `houseFlat`: `"N 75"`, `area`: `"sarenga"`, `city`: `"Bankura"`, `pincode`: `"722150"`, `phone`: `"7319112197"`
   - Pin: `lat: 22.58433959512444, lng: 88.43051844871995`
