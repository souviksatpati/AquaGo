# Test Data Isolation & Cleanup Log

## 1. Automated Test Database Isolation
- Configured `backend/src/tests/setupTestEnv.ts` (loaded via `backend/vitest.config.ts`) so all Vitest runs use `DATABASE_URL_TEST` or automatically append `?schema=test` to `DATABASE_URL`.
- Pushed Prisma schema to the `test` Postgres schema (`prisma db push --skip-generate`). Automated tests no longer touch the `public` production/development schema.

## 2. Real Database (`public` schema) Cleanup
Executed read-then-delete cleanup targeting only clearly marked test products (`"Test ..."`) and their dependent rows:

### Deleted Products (4)
- `cmx03ddm10004uey4zccer539` — `Test Retail Only mx03datn` (`1L`)
- `cmx03fwrd0004ue38gzuv9tzo` — `Test Retail Only mx03fsvs` (`1L`)
- `cmx03fvsf0002ue38qmop47ao` — `Test 20L Jar mx03fsvs` (`20L`)
- `cmx03dd3t0002uey44b6qoo7h` — `Test 20L Jar mx03datn` (`20L`)

### Deleted Dependent Rows
- **Orders deleted**: `0` (0 orders consisted exclusively of test products).
- **Mixed order preserved**: `AGO-96311` (customer `Souvik Satpati`, contains real product `Mineral water (Normal Temp)`) was preserved; only its `4` `OrderItem` rows referencing the deleted test products were removed.
- **Stock movements deleted**: `7` rows referencing the 4 test products.
- **Stock rows deleted**: `4` rows.
- **Price history rows deleted**: `0` rows.

### Preserved Records
- Real product (`Mineral water (Normal Temp)`), real dealer (`Gurepara rath traders`), all customers, partners, and all 6 orders remain intact.
- Duplicate saved address (`cmx0244b9001euew8nksgigbn` for `Souvik Satpati`) was merged/removed in Phase 4, keeping the primary default address `cmx01cf0a000auew849mto75v`.
