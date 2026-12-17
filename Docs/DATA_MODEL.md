# BMS — MongoDB Data Model (`Docs/DATA_MODEL.md`)

**Project:** BMS (Business Management and Point-of-Sale System)  
**Source of Truth:** [Docs/requirements.md](requirements.md) (`FR-01`–`FR-30`), [AGENTS.md](../AGENTS.md) (Section 7 & 8)  
**Design Principles:** Query/access-pattern-first modeling, single owning feature per collection, integer paise for all monetary values (`100` paise = `₹1.00`, never floats), `_id`-only cross-feature references, bounded embeds (no unbounded arrays), immutable historical snapshots on bills, and `schemaVersion` on every document.

---

## 1. Global Conventions

- **Money Representation:** All currency fields use `Number` (integer paise, `bsonType: "int"` or `"long"`), suffixed with `Paise` (e.g., `mrpPaise`, `netPayablePaise`). Tax/discount/margin percentages use integer basis points (`bps`, `100 bps = 1.00%`) or validated numbers with explicit precision rules.
- **Schema Versioning:** Every collection stores `schemaVersion: { type: Number, required: true, default: 1 }` and uses Mongoose + MongoDB `$jsonSchema` validation (`validationLevel: "strict"`, `validationAction: "error"`).
- **Soft Deletion:** Eligible deletions (`FR-07`, `FR-17`, `FR-20`) use soft-delete fields (`isDeleted`, `deletedAt`, `deletedBy`) rather than destructive removal, preventing orphaned historical references.
- **Cross-Feature Ownership:** A feature may only query/mutate its own collection(s). Cross-feature actions run inside a MongoDB multi-document transaction owned by the initiating feature, invoking other features' public service methods with the `session` passed in.

---

## 2. Collection Ownership & Relationship Map

| Collection | Owner Feature | Primary Purpose | Key References (`_id` only) |
| :--- | :--- | :--- | :--- |
| `users` | `users` (read by `auth`) | Shop Owner (`Admin`) & Staff (`User`) accounts + granular permissions | — |
| `parties` | `parties` | Supplier master directory | — |
| `departments` | `parties` | Product category/department directory | — |
| `customers` | `customers` | Customer directory & summary balances | — |
| `counters` | `purchases` / `sales` (per-sequence docs) | Atomic sequential counters (`barcode`, `purchaseBill`, `saleBill`, etc.) | — |
| `items` | `inventory` | Product catalog & per-item low-stock thresholds | `departmentId` → `departments` |
| `unit_barcodes` | `inventory` | One document per physical purchased unit & unique barcode | `itemId` → `items`, `purchaseBillId` → `purchase_bills`, `saleBillId` → `sale_bills` |
| `old_data_items` | `inventory` | Imported legacy ("Old Data") stock rows | `importBatchId` → `backups` |
| `purchase_bills` | `purchases` | Cash/Credit supplier purchase bills (with embedded line items & snapshots) | `partyId` → `parties`, `createdBy` → `users` |
| `sale_bills` | `sales` | POS Cash/Online/Split/Partial sale bills (with embedded line items & snapshots) | `customerId` → `customers`, `createdBy` → `users` |
| `return_bills` | `returns` | Sales Return & Purchase Return bills | `originalSaleBillId` → `sale_bills`, `partyId` → `parties`, `customerId` → `customers` |
| `exchange_bills` | `exchanges` | Single-transaction Customer Exchange ("Replace") bills | `customerId` → `customers`, `createdBy` → `users` |
| `credit_accounts` | `borrow` | Payables & Receivables tracking per credit bill | `billId` (`purchase_bills` / `sale_bills`), `partyId` / `customerId` |
| `borrow_payments` | `borrow` | Individual installment payments for credit bills | `creditAccountId` → `credit_accounts`, `recordedBy` → `users` |
| `ledgers` | `accounting` | Chart of accounts / double-entry ledgers | `partyId` / `customerId` (optional link) |
| `vouchers` | `accounting` | Double-entry vouchers (`Payment`, `Receipt`, `Contra`, `Journal`, `Purchase`, `Sales`) | `sourceBillId` (optional), `createdBy` → `users` |
| `shop_settings` | `settings` | Singleton Shop Info & Receipt Printer configuration | `updatedBy` → `users` |
| `backups` | `backup` | Backup metadata snapshots & Old Data import batches | `createdBy` → `users` |
| `audit_logs` | `audit` | Append-only audit trail for sensitive/destructive actions | `actorUserId` → `users` |

---

## 3. Collection Specifications (Access-Pattern Driven)

### 3.1 `users` (Owner: `users` / `auth`)
- **Access Patterns:**
  - `FR-01`: Check `countDocuments({}) === 0` before allowing first-time Admin setup.
  - `FR-02`: Find active user by `username` on login.
  - `FR-03`, `FR-29`: List all users, toggle `isActive`, reset password, update granular Staff permissions, enforce lockout rules (block deleting/deactivating last active user or self).
- **Schema:**
  - `username`: `String`, required, trimmed, unique (case-insensitive normalized `usernameNormalized`)
  - `passwordHash`: `String`, required (`bcryptjs` hash; excluded by default in queries)
  - `role`: `String`, enum `['Admin', 'User']`, required
  - `isActive`: `Boolean`, required, default `true`
  - `permissions`: embedded 1:1 subdocument (`canViewCostPrice`, `maxDiscountPct`, `canEditSaleBills`, `canRecordBorrowPayments`, `canManageVouchers`, `canViewProfitReport`, `canViewBalanceSheet`, `canExportReports`)
  - `lastLoginAt`: `Date`
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ usernameNormalized: 1 }` (unique)
  - `{ role: 1, isActive: 1 }` (fast active-user / lockout check)

---

### 3.2 `parties` & `departments` (Owner: `parties`)
- **Access Patterns:**
  - `FR-17`, `FR-25`: Search/list unique parties (`name`, `phone`, `gstNumber`) and unique departments; update contact/address/GST or rename without mutating historical bills; check references before Admin delete.
- **`parties` Schema:**
  - `name`, `nameNormalized` (unique), `phone`, `address`, `gstNumber`, `isDeleted` (`false`), `deletedAt`, `deletedBy`, `schemaVersion` (`1`)
- **`departments` Schema:**
  - `name`, `nameNormalized` (unique), `isDeleted` (`false`), `deletedAt`, `deletedBy`, `schemaVersion` (`1`)
- **Indexes:**
  - `parties`: `{ nameNormalized: 1 }` (unique), `{ phone: 1 }`
  - `departments`: `{ nameNormalized: 1 }` (unique)

---

### 3.3 `customers` (Owner: `customers`)
- **Access Patterns:**
  - `FR-09`, `FR-26`: Autocomplete/search customers by `name` or `phone`; update `name`/`phone`; open Customer History Drawer (past sale bills, return/exchange bills, total outstanding credit balance).
- **Schema:**
  - `name`: `String`, required
  - `phone`: `String`, indexed (unique sparse if provided, or normalized digits)
  - `outstandingCreditPaise`: `Number` (int >= 0, maintained transactionally with `borrow`)
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ phone: 1 }` (unique, sparse)
  - `{ name: 1 }`

---

### 3.4 `counters` (Owner: `purchases` / `sales` / `accounting`)
- **Access Patterns:**
  - `FR-05`, `FR-22`: Atomically reserve sequential blocks of unit barcodes (`$inc: { seq: qty }`) and sequential bill/voucher numbers (`SB-`, `PB-`, `V-`) with overlap safeguards when Admin updates `Last Barcode`.
- **Schema:**
  - `_id`: `String` (`'unit_barcode'`, `'sale_bill'`, `'purchase_bill'`, `'voucher'`, etc.)
  - `seq`: `Number` (integer >= 0)
  - `prefix`: `String`
  - `updatedBy`: `ObjectId`
  - `schemaVersion`: `Number` (`1`), `updatedAt`
- **Indexes:** `_id` primary index only.

---

### 3.5 `items` (Owner: `inventory`)
- **Access Patterns:**
  - `FR-16`, `FR-24`, `FR-25`: List `All Items` catalog with search, department filter, remaining stock, projected margin, and `Low Stock Only` filter (`remainingQty < minStockThreshold && minStockThreshold > 0`); compute `Stock Valuation`; Admin update item metadata & `minStockThreshold`.
- **Schema:**
  - `name`: `String`, required
  - `nameNormalized`: `String`, required
  - `size`: `String`, required
  - `departmentId`: `ObjectId` (ref `departments`), required
  - `departmentNameSnapshot`: `String`
  - `purchasedQty`: `Number` (int >= 0)
  - `soldQty`: `Number` (int >= 0)
  - `returnedToSupplierQty`: `Number` (int >= 0)
  - `remainingQty`: `Number` (int >= 0)
  - `avgBuyRatePaise`: `Number` (int >= 0)
  - `intendedSellPricePaise`: `Number` (int >= 0)
  - `minStockThreshold`: `Number` (int >= 0, `0` disables alerts)
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ nameNormalized: 1, size: 1, departmentId: 1 }` (unique composite catalog identity)
  - `{ departmentId: 1, remainingQty: 1 }`
  - `{ minStockThreshold: 1, remainingQty: 1 }` (Low Stock Alerts widget & bell badge)

---

### 3.6 `unit_barcodes` (Owner: `inventory`)
- **Access Patterns:**
  - `FR-05`: Generate 1 document per physical unit saved on purchase; view/print barcodes for a `purchaseBillId`.
  - `FR-07`: Verify `sold === 0` before deleting a `purchaseBillId` (`countDocuments({ purchaseBillId, status: { $ne: 'AVAILABLE' } }) === 0`).
  - `FR-08`, `FR-09`, `FR-13`, `FR-14`: O(1) lookup by unique `barcode` during POS scan, Exchange, Sales Return, and Purchase Return.
- **Schema:**
  - `barcode`: `String`, required, unique (sequential, never reused)
  - `itemId`: `ObjectId`, required
  - `itemNameSnapshot`: `String`, required
  - `sizeSnapshot`: `String`, required
  - `purchaseBillId`: `ObjectId`, required
  - `saleBillId`: `ObjectId` (null when unsold/returned)
  - `exchangeBillId`: `ObjectId`
  - `purchaseReturnBillId`: `ObjectId`
  - `buyRatePaise`: `Number` (int >= 0, effective cost)
  - `sellPricePaise`: `Number` (int >= 0, intended retail MRP unaffected by supplier discount)
  - `status`: `String`, enum `['AVAILABLE', 'SOLD', 'RETURNED_TO_SUPPLIER', 'DELETED']`, required
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ barcode: 1 }` (unique)
  - `{ purchaseBillId: 1, status: 1 }`
  - `{ saleBillId: 1 }`
  - `{ itemId: 1, status: 1 }`

---

### 3.7 `old_data_items` (Owner: `inventory`)
- **Access Patterns:**
  - `FR-09`, `FR-16`, `FR-22`: Search by `barcode`, `itemCode`, or `itemName` on POS (prompting disambiguation when `itemCode` matches multiple sizes/prices); list paginated `Old Data Stock`; atomic transactional overwrite on validated import.
- **Schema:**
  - `legacyUniqueId`: `String`, required, unique
  - `itemCode`: `String`, required
  - `barcode`: `String`, required, unique
  - `itemName`: `String`, required
  - `size`: `String`
  - `purchaseMrpPaise`: `Number` (int >= 0)
  - `saleMrpPaise`: `Number` (int >= 0)
  - `remainingQty`: `Number` (int >= 0)
  - `soldQty`: `Number` (int >= 0)
  - `returnCount`: `Number` (int >= 0)
  - `importBatchId`: `ObjectId`
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ legacyUniqueId: 1 }` (unique)
  - `{ barcode: 1 }` (unique)
  - `{ itemCode: 1 }`
  - `{ itemName: 1 }`

---

### 3.8 `purchase_bills` (Owner: `purchases`)
- **Access Patterns:**
  - `FR-04`, `FR-06`, `FR-07`, `FR-18`, `FR-19`: List active vs. `Deleted Bills` filtered by `paymentType` (`Cash` / `Credited`), `partyId`, and `billDate` range; inspect embedded line items + supplier snapshot; soft-delete when zero units sold.
- **Embed vs. Reference:** Line items (`max ~100` bounded per bill) and supplier snapshot are **embedded** inside `purchase_bills` so bill inspection and historical totals never change if `parties` or `items` are edited later.
- **Schema:**
  - `billNumber`: `String`, required, unique
  - `billDate`: `Date`, required
  - `invoiceNumber`: `String`
  - `paymentType`: `String`, enum `['Cash', 'Credited']`, required (auto-set to `'Cash'` if full total paid upfront)
  - `partyId`: `ObjectId`, required
  - `partySnapshot`: `{ name, phone, address, gstNumber }`
  - `items`: bounded array of `{ itemId, itemName, departmentId, departmentName, size, quantity, buyRatePaise, marginBps, intendedSellPricePaise, lineCostPaise }`
  - `cgstBps`, `sgstBps`, `igstBps`: `Number` (int >= 0)
  - `supplierDiscountBps`: `Number` (int >= 0, reduces payable only)
  - `subtotalPaise`, `taxAmountPaise`, `discountAmountPaise`, `netPayablePaise`, `upfrontPaidPaise`: `Number` (int >= 0)
  - `dueDate`: `Date`
  - `isDeleted`: `Boolean`, default `false`
  - `deletedAt`: `Date`, `deletedBy`: `ObjectId`
  - `createdBy`: `ObjectId`, required
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ billNumber: 1 }` (unique)
  - `{ isDeleted: 1, billDate: -1, paymentType: 1 }`
  - `{ partyId: 1, billDate: -1 }`

---

### 3.9 `sale_bills` (Owner: `sales`)
- **Access Patterns:**
  - `FR-09`–`FR-12`, `FR-18`, `FR-19`, `FR-26`, `FR-30`: Create POS bills; filter Sale Bills by `paymentMode` / Cash vs Credited, `billDate` range, `customerId`, `billNumber`; lookup original bill for Sales Return (`FR-14`) and Edit Sale Bill (`FR-12`); Dashboard KPIs & charts (`FR-18`); Profit Report line items (`FR-19`).
- **Embed vs. Reference:** Line items (bounded per receipt) and customer snapshot are **embedded** with cost/MRP/override price snapshots at sale time and `returnedQty` tracking per line item (`FR-14` return cap enforcement).
- **Schema:**
  - `billNumber`: `String`, required, unique
  - `billDate`: `Date`, required
  - `customerId`: `ObjectId` (optional)
  - `customerSnapshot`: `{ name, phone }`
  - `paymentMode`: `String`, enum `['Cash', 'Online', 'Split', 'Partial']`, required (auto-set to `'Cash'` if `Partial` has full upfront payment)
  - `paymentCategory`: `String`, enum `['Cash', 'Credited']`, required
  - `cashPaidPaise`, `onlinePaidPaise`, `upfrontPaidPaise`: `Number` (int >= 0)
  - `dueDate`: `Date`
  - `items`: bounded array of `{ stockSource: 'NEW' | 'OLD_DATA', unitBarcodeId, oldDataItemId, barcode, itemId, itemName, size, costPricePaise, mrpPaise, quantity, returnedQty, overridePricePaise, lineTotalPaise }`
  - `subtotalPaise`, `discountBps`, `discountAmountPaise`, `netPayablePaise`: `Number` (int >= 0)
  - `isDeleted`: `Boolean`, default `false`
  - `createdBy`: `ObjectId`, required
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `{ billNumber: 1 }` (unique)
  - `{ isDeleted: 1, billDate: -1, paymentCategory: 1 }`
  - `{ customerId: 1, billDate: -1 }`
  - `{ 'customerSnapshot.phone': 1 }`

---

### 3.10 `return_bills` & `exchange_bills` (Owners: `returns`, `exchanges`)
- **Access Patterns:**
  - `FR-08`, `FR-14`: List Purchase Return Bills & Sales Return Bills filtered by `returnType` and `returnDate` range; inspect returned barcodes/quantities & reason.
  - `FR-13`, `FR-19`: List Replace Bills filtered by date range; inspect returned vs. replacement items and net difference.
- **`return_bills` Schema:**
  - `returnNumber` (unique), `returnType` (`'SALES_RETURN' | 'PURCHASE_RETURN'`), `returnDate`, `originalSaleBillId`, `partyId`, `customerId`, `reason` (required), `items` (embedded bounded array: `{ stockSource, unitBarcodeId, oldDataItemId, barcode, itemName, size, quantity, unitAmountPaise, lineTotalPaise }`), `totalAmountPaise`, `createdBy`, `schemaVersion` (`1`)
- **`exchange_bills` Schema:**
  - `exchangeNumber` (unique), `exchangeDate`, `customerId`, `customerSnapshot`, `returnedItems` (embedded), `newItems` (embedded), `discountPaise`, `netDifferencePaise` (signed integer: `> 0` customer pays, `< 0` refund/credit), `note`, `createdBy`, `schemaVersion` (`1`)
- **Indexes:**
  - `return_bills`: `{ returnNumber: 1 }` (unique), `{ returnType: 1, returnDate: -1 }`, `{ originalSaleBillId: 1 }`
  - `exchange_bills`: `{ exchangeNumber: 1 }` (unique), `{ exchangeDate: -1 }`, `{ customerId: 1 }`

---

### 3.11 `credit_accounts` & `borrow_payments` (Owner: `borrow`)
- **Access Patterns:**
  - `FR-15`: Compute KPIs (`Total Borrow`, `Pending Bills`, `Paid Today`, `Overdue Bills`); filter/sort Payables (`PURCHASE`) and Receivables (`SALE`) by search term, bill/due date range, and status (`Pending`, `Partial`, `Paid`, `Overdue`); record installment payments and view payment history.
- **Why Separate `borrow_payments`:** Separating individual payments from `credit_accounts` avoids unbounded embedded arrays on long-running accounts and allows direct indexed aggregation for `Paid Today` across all bills.
- **`credit_accounts` Schema:**
  - `accountType`: `String`, enum `['RECEIVABLE', 'PAYABLE']`, required
  - `billId`: `ObjectId`, required, unique per `(accountType, billId)`
  - `billNumber`: `String`, required
  - `billDate`: `Date`, required
  - `dueDate`: `Date`
  - `counterpartyId`: `ObjectId`, required (`customerId` or `partyId`)
  - `counterpartyName`: `String`, required
  - `counterpartyPhone`: `String`
  - `totalAmountPaise`, `paidAmountPaise`, `remainingAmountPaise`: `Number` (int >= 0)
  - `status`: `String`, enum `['Paid', 'Partial', 'Pending', 'Overdue']`, required
  - `isDeleted`: `Boolean`, default `false`
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **`borrow_payments` Schema:**
  - `creditAccountId`: `ObjectId`, required
  - `accountType`: `String`, enum `['RECEIVABLE', 'PAYABLE']`, required
  - `amountPaise`: `Number` (int > 0), required
  - `paymentDate`: `Date`, required
  - `paymentMode`: `String`, enum `['Cash', 'UPI', 'Bank', 'Card', 'Other']`, required
  - `referenceNumber`: `String`
  - `notes`: `String`
  - `recordedBy`: `ObjectId`, required
  - `schemaVersion`: `Number` (`1`), `createdAt`
- **Indexes:**
  - `credit_accounts`: `{ accountType: 1, billId: 1 }` (unique), `{ isDeleted: 1, accountType: 1, status: 1, dueDate: 1 }`, `{ counterpartyId: 1 }`
  - `borrow_payments`: `{ creditAccountId: 1, paymentDate: -1 }`, `{ paymentDate: -1 }` (`Paid Today` metric)

---

### 3.12 `ledgers` & `vouchers` (Owner: `accounting`)
- **Access Patterns:**
  - `FR-20`: Manage chart of accounts grouped by standard account groups (`Asset`, `Liability`, `Income`, `Expense`, `Equity` / sub-groups); create/edit/list vouchers (`Payment`, `Receipt`, `Contra`, `Journal`, auto `Purchase`, auto `Sales`); generate Ledger Statement, Day Book, Trial Balance, Profit & Loss, and Balance Sheet.
- **`ledgers` Schema:**
  - `name`: `String`, required, unique (`nameNormalized`)
  - `accountGroup`: `String`, required (standard accounting group)
  - `openingBalancePaise`: `Number` (int >= 0), required
  - `openingBalanceType`: `String`, enum `['Dr', 'Cr']`, required
  - `contactDetails`: `{ phone, address, gstNumber }`
  - `isSystem`: `Boolean`, default `false`
  - `isDeleted`: `Boolean`, default `false`
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **`vouchers` Schema:**
  - `voucherNumber`: `String`, required, unique
  - `voucherType`: `String`, enum `['Payment', 'Receipt', 'Contra', 'Journal', 'Purchase', 'Sales']`, required
  - `voucherDate`: `Date`, required
  - `isAutoGenerated`: `Boolean`, default `false`
  - `sourceFeature`: `String`, `sourceBillId`: `ObjectId`
  - `narration`: `String`
  - `entries`: bounded array (`>= 2` lines) of `{ ledgerId, ledgerNameSnapshot, debitPaise, creditPaise }` — **invariant:** `sum(debitPaise) === sum(creditPaise) > 0`
  - `reversalOfVoucherId`: `ObjectId` (used for accounting corrections/deletions without mutating balanced history)
  - `isDeleted`: `Boolean`, default `false`
  - `createdBy`: `ObjectId`, required
  - `schemaVersion`: `Number` (`1`), `createdAt`, `updatedAt`
- **Indexes:**
  - `ledgers`: `{ nameNormalized: 1 }` (unique), `{ isDeleted: 1, accountGroup: 1 }`
  - `vouchers`: `{ voucherNumber: 1 }` (unique), `{ isDeleted: 1, voucherDate: -1, voucherType: 1 }`, `{ 'entries.ledgerId': 1, voucherDate: -1 }`, `{ sourceBillId: 1 }`

---

### 3.13 `shop_settings`, `backups`, `audit_logs` (Owners: `settings`, `backup`, `audit`)
- **`shop_settings` (`settings`, `FR-21`):** Singleton document (`_id: 'default'`) storing `shopName`, `phone`, `address`, `gstNumber`, `receiptFooterNote`, and `printer: { connectionMethod, paperWidthMm: 58 | 80, autoCut, autoPrintOnSaleSave }`, `schemaVersion: 1`.
- **`backups` (`backup`, `FR-22`):** Metadata for saved/restored snapshots & Old Data import batches (`backupType: 'FULL_BACKUP' | 'PRE_RESTORE_SAFETY' | 'OLD_DATA_IMPORT'`, `fileName`, `sizeBytes`, `recordCounts`, `createdBy`, `createdAt`, `schemaVersion: 1`). Index: `{ createdAt: -1 }`.
- **`audit_logs` (`audit`, `FR-28`):** Append-only records (`actorUserId`, `actorUsernameSnapshot`, `actionCategory`, `targetEntity`, `targetId`, `summary`, `metadata`, `createdAt`, `schemaVersion: 1`). Indexes: `{ createdAt: -1 }`, `{ actorUserId: 1, createdAt: -1 }`, `{ actionCategory: 1, createdAt: -1 }`.

---

## 4. Schema Migrations & Lifecycle Policy

1. Every schema change increments `schemaVersion` on affected collections.
2. Backward-compatible defaults or explicit batch migration scripts (`backend/src/features/<feature>/migrations/`) must accompany any breaking schema change before tightening `$jsonSchema` rules.
3. No production collection may drop or mutate historical price/tax/party snapshots stored on `purchase_bills`, `sale_bills`, or balanced `vouchers`.
