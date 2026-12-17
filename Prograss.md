# BMS — Project Progress Tracker & Step-by-Step Execution Plan

**Project:** BMS (Business Management and Point-of-Sale System)  
**Source of Truth:** [Docs/requirements.md](Docs/requirements.md) (`FR-01`–`FR-30`), [Docs/SOW.md](Docs/SOW.md) (`D-01`–`D-07`), [Docs/DATA_MODEL.md](Docs/DATA_MODEL.md), [DESIGN.md](DESIGN.md), [AGENTS.md](AGENTS.md)  
**Target Delivery Date:** 16 December 2026  
**Last Updated:** 2026-12-17

> **Rule:** Execute strictly in step order, one feature at a time. Update this file immediately upon completing each step with FR IDs covered, public exports, test status, and any assumptions or open notes.

---

## Step-by-Step Execution Plan

### Step 0 — Foundation & Environment (Completed)
- [x] **Step 0.1:** Root & backend/frontend MERN scaffold (`backend/src/app.js`, `server.js`, `config/`, `core/`, `frontend/src/app/`, `shared/`, `features/`)
- [x] **Step 0.2:** Resolve Windows Application Control Vite blocker (Vite 7 + `@rollup/wasm-node` + `esbuild-wasm` + ESLint 9)
- [x] **Step 0.3:** Initialize [Docs/DATA_MODEL.md](Docs/DATA_MODEL.md) from access patterns
- [x] **Step 0.4:** Configure [DESIGN.md](DESIGN.md) CSS tokens ([frontend/src/styles/tokens.css](frontend/src/styles/tokens.css), [global.css](frontend/src/styles/global.css))
- [x] **Step 0.5:** Build 12 reusable UI components in `frontend/src/shared/` + unit tests (`14/14` passing)
- [x] **Step 0.6:** Set up backend (`node --test`, `5/5` passing) and frontend (`vitest` + RTL, `14/14` passing) test runners
- [x] **Step 0.7:** Configure live MongoDB Atlas URI in `backend/.env` and verify DB connection (`MongoDB connected: ac-qdgk5ln-shard-00-00.rr0slw2.mongodb.net`)

---

### Phase 1 / Deliverable D-01 — Auth, Users, Permissions & Audit *(Completed — Paused for Review)*
Build order avoids circular dependencies (`shared` auth/validation middleware → `users` → `auth` → `audit` → `frontend/src/app/` router & shell):

- [x] **Step 1 — `users` feature (`FR-03`, `FR-23`, `FR-29`):**
  - Backend (`backend/src/features/users/`): `users` Mongoose model, CRUD/status/password-reset/granular-permissions service (with last-active-user & self-delete lockout guards), `zod` validation, Admin-only routes, audit event emission, tests (`users.test.js`)
  - Frontend (`frontend/src/features/users/`): `UserManagementPage` (`/admin/users`) & `StaffPermissionsPage` (`/admin/permissions`) + tests (`users.test.jsx`)
- [x] **Step 2 — `auth` feature (`FR-01`, `FR-02`, `FR-23`):**
  - Backend (`backend/src/features/auth/`): First-time Admin setup (`GET /api/auth/setup-status`, `POST /api/auth/setup` allowed only when 0 users exist), login/logout/me (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`), `express-rate-limit`, JWT signing, active-account enforcement, audit event emission, tests (`auth.test.js`)
  - Frontend (`frontend/src/features/auth/`): `AuthProvider`, `useAuth`, `AuthGatePage` (`/setup`, `/login`) + tests (`auth.test.jsx`)
- [x] **Step 3 — `audit` feature (`FR-28`, `FR-23`):**
  - Backend (`backend/src/features/audit/`): `audit_logs` model, `eventBus.onSafe('audit:record', ...)` listener, Admin-only filterable audit log query endpoint + tests (`audit.test.js`)
  - Frontend (`frontend/src/features/audit/`): Admin-only `AuditLogPage` (`/admin/audit-log`) + tests (`audit.test.jsx`)
- [x] **Step 4 — D-01 App Router, Role Guards & Shell Integration:**
  - Wired zero-dependency `React.lazy` router ([AppRouter.jsx](frontend/src/app/AppRouter.jsx)), `403` Access Restricted view, theme persistence, `AppShell` sign-out control, and backend `featureLoader` mounting ([app.js](backend/src/app.js)) + tests ([app.test.jsx](frontend/src/app/app.test.jsx))
  - Paused for user review before starting D-02

---

### Phase 2 / Deliverable D-02 — Parties, Inventory Core, Purchases & Barcodes *(Completed)*
- [x] **Step 5 — `parties` feature (`FR-17`, `FR-25`):** Supplier Parties & Product Departments CRUD, uniqueness checks, safe edits, Admin delete reference guard ([parties](backend/src/features/parties/index.js) backend + [parties](frontend/src/features/parties/index.js) frontend + tests)
- [x] **Step 6 — `inventory` core service (`FR-04`, `FR-05`, `FR-07`, `FR-08`, `FR-16` foundation):** `items`, `unit_barcodes`, and atomic `counters` service supporting transactional purchase intake, sequential `BC000001`-style unit barcode generation, sold-unit checks, and supplier return deductions ([inventory](backend/src/features/inventory/index.js) + tests)
- [x] **Step 7 — `purchases` feature (`FR-04`, `FR-05`, `FR-06`, `FR-07`):** Cash/Credit purchase bills, CGST/SGST/IGST, supplier discount isolation, Credit-to-Cash upfront conversion, sequential barcode generation & printable A4 Code-128B label sheet modal, Active/Deleted Bills tabs, Admin eligible deletion ([purchases](backend/src/features/purchases/index.js) backend + [purchases](frontend/src/features/purchases/index.js) frontend + tests)
- [x] **Step 8 — `returns` (Purchase Return slice `FR-08`):** Unsold barcode purchase returns & Purchase Return Bills listing ([returns](backend/src/features/returns/index.js) backend + [returns](frontend/src/features/returns/index.js) frontend + tests)

---

### Phase 3 / Deliverable D-03 — POS Sales, Exchanges & Sales Returns *(Completed)*
- [x] **Step 9 — `customers` feature (`FR-26`):** Customer directory, unique phone check, search, updates, and history drawer (`Sale Bills`, `Returns & Exchanges`, `Credit Balance`) ([customers](backend/src/features/customers/index.js) backend + [customers](frontend/src/features/customers/index.js) frontend + tests)
- [x] **Step 10 — `sales` feature (`FR-09`, `FR-10`, `FR-11`, `FR-12`, `FR-30`):** POS billing across new & Old Data stock (with multi-match disambiguation), synchronized discounts & overrides + Staff limit/zero-floor caps, Cash/Online/Split/Partial auto-Cash conversion, `80mm`/`58mm` thermal receipt & shareable summary modal, Sale Bill listing & Edit modal ([sales](backend/src/features/sales/index.js) backend + [sales](frontend/src/features/sales/index.js) frontend + tests)
- [x] **Step 11 — `exchanges` feature (`FR-13`):** Single-transaction Replace / Exchange (restoring returned sold units, marking new stock sold, net difference calculation) & Replace Bills list ([exchanges](backend/src/features/exchanges/index.js) backend + [exchanges](frontend/src/features/exchanges/index.js) frontend + tests)
- [x] **Step 12 — `returns` feature (`FR-08`, `FR-14`):** Sales Returns via original bill lookup (enforcing sold minus returned quantity cap) or sold barcode scan, restoring inventory & listing Sales Return Bills ([returns](backend/src/features/returns/index.js) backend + [returns](frontend/src/features/returns/index.js) frontend + tests)

---

### Phase 4 / Deliverable D-04 & D-05 — Credit Borrow & Full Inventory *(Completed)*
- [x] **Step 13 — `borrow` feature (`FR-15`, `FR-30`):** Supplier Payables & Customer Receivables (`credit_accounts`, `borrow_payments`), automatic Overdue status, transactional installment payments, payment history, auto-sync from Credited bills ([borrow](backend/src/features/borrow/index.js) backend + [borrow](frontend/src/features/borrow/index.js) frontend + tests)
- [x] **Step 14 — `inventory` full UI & thresholds (`FR-16`, `FR-24`, `FR-25`):** All Items, Stock Valuation, Old Data Stock API & views, Admin minimum stock alert threshold updates ([inventory](backend/src/features/inventory/index.js) backend + [inventory](frontend/src/features/inventory/index.js) frontend)

---

### Phase 5 / Deliverable D-06 & D-07 — Dashboard, Reports, Accounting, Settings & Backups *(Completed)*
- [x] **Step 15 — `accounting` feature (`FR-20`, `FR-27`):** Ledgers, double-entry Payment/Receipt/Contra/Journal + auto Purchase/Sales/Borrow Vouchers, Ledger Statement, Day Book, Trial Balance, Balance Sheet, Profit & Loss ([accounting](backend/src/features/accounting/index.js) backend + [accounting](frontend/src/features/accounting/index.js) frontend + tests)
- [x] **Step 16 — `dashboard` feature (`FR-18`, `FR-24`):** Period-scoped live KPIs, charts, low-stock alerts, recent sales/purchases/activity from MongoDB ([dashboard](backend/src/features/dashboard/index.js) backend + [dashboard](frontend/src/features/dashboard/index.js) frontend + tests)
- [x] **Step 17 — `reports` feature (`FR-19`, `FR-27`):** Live Analytics (Purchase/Sale/Replace/Sold Items/Deleted Bills), Monthly Report, Profit Report, CSV export ([reports](backend/src/features/reports/index.js) backend + [reports](frontend/src/features/reports/index.js) frontend + tests)
- [x] **Step 18 — `settings` feature (`FR-21`, `FR-22`, `FR-23`):** Shop Info, Receipt Printer settings, Admin Barcode Counter controls in MongoDB ([settings](backend/src/features/settings/index.js) backend + [settings](frontend/src/features/settings/index.js) frontend + tests)
- [x] **Step 19 — `backup` feature (`FR-22`, `FR-23`):** Timestamped Backup/Download/Restore (pre-restore safety backup) & atomic validated Legacy Old Data CSV import with rollback ([backup](backend/src/features/backup/index.js) backend + [backup](frontend/src/features/backup/index.js) frontend)

---

### Phase 6 — Final Acceptance & E2E Verification
- [x] **Step 20:** End-to-end verification of `FR-01`–`FR-30` and all 12 Business Rules in [Docs/requirements.md](Docs/requirements.md) (Target: 16 December 2026; Completed: 2026-12-17)

---

## Completed Tasks Log

### 2026-12-17 — Phase 6 Final Acceptance & E2E Verification (`FR-01`–`FR-30`, Business Rules 1–12)
- [x] Added HTTP-level E2E acceptance harness ([acceptance.harness.js](backend/src/acceptance.harness.js)) that boots the real `createApp()` against a throwaway MongoDB database derived from `MONGO_URI`, runs requests over `127.0.0.1`, and drops the throwaway database on cleanup (live database never touched)
- [x] Added 20 acceptance tests ([acceptance.test.js](backend/src/acceptance.test.js)) covering `FR-01`–`FR-30` and all 12 Business Rules: auth/users/permissions, parties/departments, purchases/barcodes/deletion, Old Data import/rollback, inventory/catalog/thresholds/valuation, POS sales/discount caps/auto-cash, exchanges, purchase returns, sales returns (bill + barcode, credit adjustment, return-qty cap), sale bill editing, borrow payables/receivables/payments/statuses, customer directory/history, dashboard, reports/Profit Report gating, accounting ledgers/vouchers/statements/trial balance/P&L/balance sheet, settings/printer/barcode-counter overlap guard, Staff 403 sweep + dynamic permissions, audit trail, and backup/restore with pre-restore safety snapshot
- [x] Fixed acceptance bugs found during verification within their owning features: accounting ledger/voucher CRUD + balanced auto-vouchers for sales/purchases/returns/exchanges/borrow payments + signed statements, borrow account sync/return adjustments/payments, returns credit-balance adjustments and purchase-bill linkage, sale edit re-sync and cap enforcement, barcode-counter overlap confirmation guard, backup EJSON round-trip + transactional restore + old-data safety snapshot, cost-price hiding for Staff, and frontend export/print gaps
- [x] Verified: backend `npm test` **47/47 passing** (including 20 new acceptance tests), frontend `npx vitest run` **33/33 passing**, `npx eslint .` **0 errors** (1 pre-existing warning in `empty-state.jsx`), `npx vite build` succeeds
- [x] Untested/assumptions: physical thermal-printer output, real browser printing/download UX, and visual responsiveness were not exercised end-to-end; acceptance suite assumes Atlas connectivity from `backend/.env` and creates/drops its own throwaway DB. Open decision "A" confirmed: Staff may edit sale bills, record borrow payments, and create vouchers only when granular permissions allow.

### 2026-12-16 — Complete Live MongoDB Routes & Frontend Data Fetching (Phases 4 & 5)
- [x] Replaced all remaining UI demo/mock data in `dashboard`, `borrow`, `inventory`, `reports`, `accounting`, `settings`, `backup`, and `purchases/BarcodeLabelsPage` with real MongoDB collections, Mongoose schemas, Zod validation, transactions, and Express `/api/*` endpoints mounted in [backend/src/app.js](backend/src/app.js)
- [x] Updated [Prograss.md](Prograss.md) across `FR-15`, `FR-16`, `FR-18`, `FR-19`, `FR-20`, `FR-21`, `FR-22`, `FR-24`, and `FR-27`

### 2026-12-16 — Vastraa UI Adoption & Complete Placeholder Screens (Frontend UI)
- [x] Added approved Tailwind CSS v4 (`@tailwindcss/vite`), `@radix-ui/*` primitives, `react-router-dom`, `recharts`, `clsx`, `tailwind-merge`, `class-variance-authority`, and `@fontsource-variable/manrope` + `@fontsource-variable/jetbrains-mono` in [frontend/package.json](frontend/package.json) and [vite.config.js](frontend/vite.config.js)
- [x] Ported Vastraa tokens & styles ([tokens.css](frontend/src/styles/tokens.css), [global.css](frontend/src/styles/global.css)), `shared/ui/` Radix primitives, `shared/components/` (`PageHeader`, `KpiCard`, `ChartCard`, `DataTable`, `BarcodeInput`, `SearchBox`, `StatusChip`, `BrandMark`, `Modal`, `ConfirmDialog`, `DateRangePicker`, `EmptyState`), and floating `ToastProvider` in pure ES-module JavaScript
- [x] Built the Vastraa shell ([VastraaAppShell.jsx](frontend/src/app/VastraaAppShell.jsx), white accordion [Sidebar.jsx](frontend/src/app/Sidebar.jsx), [Topbar.jsx](frontend/src/app/Topbar.jsx), `⌘K` [CommandPalette.jsx](frontend/src/app/CommandPalette.jsx), [guards.jsx](frontend/src/app/guards.jsx), [navigation.js](frontend/src/app/navigation.js)), [AuthLayout.jsx](frontend/src/features/auth/components/AuthLayout.jsx), [AuthGatePage](frontend/src/features/auth/pages/AuthGatePage/index.jsx), and [AccessDeniedPage.jsx](frontend/src/features/access/pages/AccessDeniedPage.jsx) connected to real `/api/auth`
- [x] Upgraded POS [NewSalePage](frontend/src/features/sales/pages/NewSalePage/index.jsx) & 4-tab [ReceiptPreviewModal](frontend/src/features/sales/components/ReceiptPreviewModal/index.jsx) (58mm/80mm thermal + Digital bill + Payment reminder) and added [BarcodeLabelsPage](frontend/src/features/purchases/pages/BarcodeLabelsPage/index.jsx), while keeping all existing Phase 1–3 pages wired to live Express/MongoDB APIs
- [x] Built full interactive UI screens (removing all `ComingSoonPage` / placeholder stubs) for [dashboard](frontend/src/features/dashboard/index.js), [borrow](frontend/src/features/borrow/index.js), [inventory](frontend/src/features/inventory/index.js), [reports](frontend/src/features/reports/index.js), [accounting](frontend/src/features/accounting/index.js), [settings](frontend/src/features/settings/index.js), and [backup](frontend/src/features/backup/index.js), plus updated [DESIGN.md](DESIGN.md)

### 2026-12-16 — UI Navigation Restructuring (10 Top-Level Tabs + Sub-Tabs)
- [x] Updated [AppRouter.jsx](frontend/src/app/AppRouter.jsx), [SubTabWorkspace.jsx](frontend/src/app/SubTabWorkspace.jsx), [PurchaseReturnPage](frontend/src/features/returns/pages/PurchaseReturnPage/index.jsx), [SalesReturnPage](frontend/src/features/returns/pages/SalesReturnPage/index.jsx), and [DESIGN.md](DESIGN.md) to use the 10-tab sidebar (`Dashboard`, `Purchases`, `Sales`, `Items & Stock`, `Parties`, `Departments`, `Reports`, `Tally`, `Settings`, `Admin`) with underline sub-tabs inside each module

### 2026-12-16 — Deliverable D-03 (`customers`, `sales`, `exchanges`, `returns` FR-14)
- [x] Extended `inventory` ([inventory.model.js](backend/src/features/inventory/inventory.model.js), [inventory.service.js](backend/src/features/inventory/inventory.service.js), [inventory.routes.js](backend/src/features/inventory/inventory.routes.js)) with `OldDataItem` schema, `lookupPosItems` (new + Old Data disambiguation), `lookupSoldBarcode`, `markStockSold`, and `restoreStockUnits`
- [x] Built backend & frontend `customers`, `sales`, `exchanges`, and `returns` (Sales Return `FR-14`) modules, wired into [backend/src/app.js](backend/src/app.js) and [AppRouter.jsx](frontend/src/app/AppRouter.jsx)
- [x] Verified `19/19` backend tests (`node --test`), `32/32` frontend tests (`vitest`), `eslint .`, and `vite build`

### 2026-12-15 — Deliverable D-02 (`parties`, `inventory` core, `purchases`, `returns` FR-08)
- [x] Built backend `parties`, `inventory`, `purchases`, and `returns` (Purchase Return slice) mounted via `featureLoader` in [backend/src/app.js](backend/src/app.js) with transactional wrapper [transaction.js](backend/src/shared/utils/transaction.js), atomic sequential barcode generation, supplier discount isolation, Credit-to-Cash conversion, and Party/Department/Purchase reference guards
- [x] Built frontend `PartiesPage`, `DepartmentsPage`, `NewPurchasePage`, `PurchaseBillsPage`, `BarcodeLabelSheetModal` (zero-dependency Code-128B SVG renderer), and `PurchaseReturnPage`, wired into lazy-loaded [AppRouter.jsx](frontend/src/app/AppRouter.jsx)
- [x] Verified `15/15` backend tests (`node --test`), `27/27` frontend tests (`vitest`), `eslint .`, and `vite build`

### 2026-12-15 — Deliverable D-01 (`users`, `auth`, `audit`, Role Guards & Router)
- [x] Added root [package.json](package.json) and [scripts/dev.mjs](scripts/dev.mjs) so `npm run dev` from the root directory runs both `backend` (`nodemon`) and `frontend` (`vite`) concurrently, verified via `/api/health` and Vite `/api` proxy
- [x] Built backend `users`, `auth`, and `audit` isolated feature modules mounted via `featureLoader` in [backend/src/app.js](backend/src/app.js) with `zod` boundary validation, `express-rate-limit` on `/api/auth`, `bcryptjs` password hashing, and `eventBus` audit logging
- [x] Built frontend `users`, `auth`, and `audit` feature modules plus lazy-loaded [AppRouter.jsx](frontend/src/app/AppRouter.jsx) with `403` Staff guard and `AppShell` logout/theme controls
- [x] Verified `11/11` backend tests (`node --test`), `21/21` frontend tests (`vitest`), `eslint .`, and `vite build`

### 2026-12-15 — Data Model, Design Tokens, Shared UI Library & Test Runners
- [x] Initialized [Docs/DATA_MODEL.md](Docs/DATA_MODEL.md) (`FR-01`–`FR-30` access patterns, single-owner collections, integer paise, `$jsonSchema` rules, indexes)
- [x] Configured `DESIGN.md` CSS tokens in [frontend/src/styles/tokens.css](frontend/src/styles/tokens.css) and [frontend/src/styles/global.css](frontend/src/styles/global.css)
- [x] Built all 12 reusable UI components in `frontend/src/shared/components/` (exported via [frontend/src/shared/index.js](frontend/src/shared/index.js))
- [x] Configured backend (`node --test`, `5/5` passing) and frontend (`vitest` + RTL, `14/14` passing; `eslint` clean; `vite build` clean)
- [x] Verified live MongoDB Atlas connection via [backend/src/config/db.js](backend/src/config/db.js)

### 2026-12-15 — Fix Windows Application Control Blocker in `frontend/`
- [x] Switched `frontend/` to Vite 7 (`vite@^7.3.8`, `@vitejs/plugin-react@^5.2.0`), `eslint@^9.39.5`, and WebAssembly overrides (`esbuild-wasm@^0.28.2`, `@rollup/wasm-node@^4.71.1`)

### 2026-12-15 — Environment & Project Structure Initialization
- [x] Created root `.gitignore`, `README.md`, `backend/` core/config/server, `frontend/` Vite scaffold, and reviewed all specification documents

---

## Requirements Traceability Checklist (`FR-01` – `FR-30`)

- [x] FR-01: First-time Admin setup
- [x] FR-02: Login / Logout
- [x] FR-03: User management & lockout guards
- [x] FR-04: Cash & Credit Purchase bills
- [x] FR-05: Unique sequential barcodes & label sheets
- [x] FR-06: Purchase bills listing & inspection
- [x] FR-07: Admin delete eligible purchase bill
- [x] FR-08: Purchase returns by barcode
- [x] FR-09: POS Sale bill (new + Old Data stock)
- [x] FR-10: Synchronized discounts & price overrides
- [x] FR-11: Sale receipt view & printing
- [x] FR-12: View, filter & edit Sale bills
- [x] FR-13: Customer exchanges ("Replace")
- [x] FR-14: Sales returns (bill lookup / barcode)
- [x] FR-15: Credit ("Borrow") payables & receivables
- [x] FR-16: All Items, Stock Valuation & Old Data stock
- [x] FR-17: Parties & Departments management
- [x] FR-18: Business Dashboard
- [x] FR-19: Analytics, Monthly & Profit reports
- [x] FR-20: Double-entry Ledgers, Vouchers & Statements
- [x] FR-21: Shop Info & Receipt Printer settings
- [x] FR-22: Backup/Restore, Old Data import & Barcode counter
- [x] FR-23: Strict Staff (`User`) role enforcement
- [x] FR-24: Per-item minimum stock alert thresholds
- [x] FR-25: Safe Party, Department & Item editing
- [x] FR-26: Dedicated Customer directory & history
- [x] FR-27: Export Reports & Accounting statements
- [x] FR-28: Admin-only Audit Log
- [x] FR-29: Granular per-Staff permissions
- [x] FR-30: Shareable digital customer bills & reminders
