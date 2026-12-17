STATEMENT OF WORK (SOW)
Project: BMS (Business Management and Point-of-Sale System)

1. PROJECT TITLE AND OVERVIEW

Project Title: BMS - Business Management and Point-of-Sale (POS) System
Client / Project Name: BMS ([ASSUMPTION] Single-shop retail business)
Source of Truth: Docs/requirements.md (and clarifications provided by the project owner)
Target Completion Date: 16 December 2026

Overview:
This Statement of Work defines the scope, deliverables, acceptance criteria, and completion terms for delivering the BMS Business Management and Point-of-Sale (POS) application. The system enables a retail shop owner (Admin) and store staff (User) to manage daily store operations in one place, replacing manual registers and disconnected spreadsheets. It covers supplier purchases, unit-level barcode tracking, legacy ("Old Data") inventory, customer sales, returns, exchanges, credit ("Borrow") payables and receivables, analytics and profitability reporting, double-entry accounting statements, backups, role-based access controls, audit logging, and export/sharing capabilities.

2. OBJECTIVES

- Replace manual registers and disconnected spreadsheets with one unified operational and accounting system for a single retail store.
- Track inventory accurately at the individual unit level using unique sequential barcodes, alongside imported legacy ("Old Data") stock.
- Streamline daily counter billing, discounts, receipt printing, customer exchanges, sales returns, and supplier purchase returns.
- Provide real-time visibility into supplier credit payables and customer credit receivables ("Borrow"), including automatic overdue tracking and partial payment history.
- Maintain consistent double-entry accounting records automatically from store transactions, supporting standard financial statements and profitability reports.
- Enforce role-based access control between Shop Owner (Admin) and Staff (User) accounts, backed by an Admin-only audit log and safe backup/restore controls.

3. SCOPE OF WORK (IN SCOPE)

All functional requirements FR-01 through FR-30 from Docs/requirements.md are included in scope:

3.1 Authentication, User Management, and Access Control (FR-01, FR-02, FR-03, FR-23, FR-28, FR-29)
- First-time Admin account setup required when zero accounts exist, blocked once an account exists (FR-01).
- Username and password login/logout with active-account validation and clear error handling (FR-02).
- Admin user management: create, edit, activate/deactivate, reset passwords, and delete user accounts with lockout protections (FR-03).
- Strict role-based access control blocking Staff (User) accounts from deleting records, managing users, or changing system, shop, printer, backup, data-import, or barcode counter settings (FR-23).
- [ASSUMPTION] Staff (User) accounts are restricted from viewing owner-only financial reports (Profit Report, Balance Sheet, Profit & Loss) unless explicitly granted by Admin, while Staff (User) accounts are permitted to edit existing Sale Bills (FR-12), record Borrow payments (FR-15), and create/edit Accounting Vouchers (FR-20) unless restricted under granular permissions (FR-29).
- Admin-configurable granular per-module permissions for individual Staff accounts (viewing purchase prices, discount limits, editing sale bills, viewing reports/accounting statements) (FR-29).
- Admin-only audit log recording acting user, timestamp, and change summary for bill creation/edits/deletions, payment entries, user role changes, backup restores, and legacy data overwrites (FR-28).

3.2 Purchases, Suppliers, and Barcode Generation (FR-04, FR-05, FR-06, FR-07, FR-08)
- Recording Cash and Credit purchase bills with supplier details, multiple items and sizes, CGST/SGST/IGST percentages, supplier discount percentage (without lowering intended retail sale price), and automatic Cash recording when full payment is entered upfront (FR-04).
- Automatic unique sequential barcode generation per purchased physical unit, barcode viewing per bill, and printable barcode label sheets with configurable grid size and optional fields (FR-05).
- Date-wise and payment-type filtering and line-item inspection for Purchase Bills (FR-06).
- Admin-only deletion of eligible Purchase Bills when zero units have been sold, moving deleted bills to Deleted Bills and updating active stock/accounting totals (FR-07).
- Recording Purchase Returns to suppliers by barcode with return reasons, stock/balance adjustments, and date-filtered Purchase Return Bills listing (FR-08).

3.3 Sales, Billing, Exchanges, and Returns (FR-09, FR-10, FR-11, FR-12, FR-13, FR-14, FR-30)
- Creating Sale bills by barcode scan/entry or product name search across both new stock and legacy ("Old Data") stock (with disambiguation prompt for duplicate Old Data item codes), supporting Cash, Online, Split, and Partial (Credit) payment modes, auto-Cash conversion on full upfront payment, and optional cost-price visibility toggle (FR-09).
- Synchronized bill-level discounts (presets, custom percentage, target sale amount) and per-item post-discount price overrides with zero-floor and negative-total protections (FR-10).
- Viewing and printing Sale Receipts (auto-print or standard print) using configured Shop Info and itemized payment summaries (FR-11).
- Viewing, filtering, and editing existing Sale Bills (date, bill number, customer details, discount, line prices) with automatic recalculation of totals and accounting entries (FR-12).
- Processing customer Exchanges ("Replace") in a single transaction with optional discount on new items, net price difference calculation, stock updates, and viewable Replace Bills (FR-13).
- Processing Sales Returns via original bill lookup or sold barcode scan/entry with quantity limits, return reasons, stock restoration, accounting updates, and Sales Return Bills listing (FR-14).
- Generating shareable digital bills and payment reminders (such as downloadable invoice/statement documents) for any sale or credit balance (FR-30).

3.4 Credit ("Borrow") Payables and Receivables (FR-15)
- Tracking Pending, Partial, Paid, and Overdue credit bills for both Purchases (Payables) and Sales (Receivables), including summary metrics (Total Borrow, Pending Bills, Paid Today, Overdue Bills), search/filter/sort controls, automatic Overdue classification past due date, multi-mode partial/full payment entry, and payment history (FR-15).

3.5 Inventory, Legacy Stock, Parties, Departments, and Customers (FR-16, FR-17, FR-24, FR-25, FR-26)
- Viewing All Items catalog, Stock Valuation, and Old Data Stock lists with search and pagination (FR-16).
- Adding, viewing, and (Admin-only) deleting supplier Parties and product Departments with uniqueness enforcement (FR-17).
- Configuring per-item minimum stock alert thresholds (zero disables alerts) feeding the Dashboard Low Stock Alerts list (FR-24).
- Editing existing Party details, renaming Departments, and Admin management of item catalog details without breaking historical bills, plus safe handling when deleting referenced Parties or Departments (FR-25).
- Dedicated Customer directory to search, view, and update customer names/phones and inspect per-customer sales, returns/exchanges, and outstanding credit balances (FR-26).

3.6 Dashboard, Reports, Exports, and Double-Entry Accounting (FR-18, FR-19, FR-20, FR-27)
- Business Dashboard with quick actions, selectable periods (Today, This Week, This Month, Last Month, All Time, Custom), KPIs, trend/profit/payment charts, top selling products, stock summary, low stock alerts, recent activity, and today's summary (FR-18).
- Consolidated Analytics (browsable/filterable Purchase Bills, Sale Bills, Replace Bills, Sold Items, Deleted Bills), Monthly Reports, and Profit Reports (FR-19).
- Double-entry accounting: creating/editing/deleting ledgers under standard account groups with opening balances, recording/editing Payment, Receipt, Contra, and Journal vouchers alongside auto-generated Purchase and Sales vouchers, and viewing Voucher List, Ledger Statement, Day Book, Trial Balance, Balance Sheet, and Profit & Loss statements (FR-20).
- Exporting filtered Reports and Accounting Statements (Analytics bills, Profit Reports, Monthly Reports, Borrow lists, Ledger Statements, Trial Balance, Balance Sheet, Profit & Loss) to formatted printable documents and spreadsheet files (FR-27).

3.7 Settings, Backup, Legacy Import, and Hardware Configuration (FR-21, FR-22)
- Admin configuration of Shop Info (name, phone, address, GST number, receipt footer note), Receipt Printer settings (connection method, 58 mm or 80 mm paper width, auto-cut, auto-print toggle), and test receipt printing (FR-21).
- Admin backup creation, viewing, full backup download, and restore (with automatic pre-restore safety backup), validated legacy Old Data spreadsheet replacement with automatic rollback on error, and Last Barcode counter adjustment with overlap safeguards (FR-22).

4. OUT OF SCOPE

[ASSUMPTION] Based on Section 6 of Docs/requirements.md (single-shop scope), the following are explicitly excluded unless added through Change Management:
- Public customer-facing e-commerce storefront
- Employee payroll and attendance management
- Direct government GST portal e-filing
- Multi-branch cloud synchronization
- Budget and payment terms (omitted per project owner instruction)

5. DELIVERABLES

D-01: Authentication, User Management, Role Enforcement, Granular Permissions, and Audit Log
- Description: Complete account setup, login/logout, user lifecycle management, strict Staff/Admin role enforcement, configurable per-module Staff permissions, and Admin-only audit trail.
- Covers: FR-01, FR-02, FR-03, FR-23, FR-28, FR-29

D-02: Purchase Management, Supplier Returns, and Unit Barcode System
- Description: Cash/Credit purchase billing, tax and supplier discount handling, unique per-unit barcode generation and label printing, eligible purchase bill deletion, and barcode-based purchase returns.
- Covers: FR-04, FR-05, FR-06, FR-07, FR-08

D-03: Point-of-Sale Billing, Receipts, Sale Editing, Exchanges, Sales Returns, and Digital Bill Sharing
- Description: Multi-mode POS sales across new and Old Data stock, synchronized discounts, printable receipts, editable sale bills, single-transaction exchanges, sales returns, and shareable digital bills/reminders.
- Covers: FR-09, FR-10, FR-11, FR-12, FR-13, FR-14, FR-30

D-04: Credit ("Borrow") Payables and Receivables Module
- Description: Full tracking, overdue status calculation, filtering, sorting, and partial/full payment recording for supplier payables and customer receivables.
- Covers: FR-15

D-05: Inventory Catalog, Legacy Stock, Stock Alerts, Parties, Departments, and Customer Directory
- Description: All Items catalog, Stock Valuation, Old Data Stock views, per-item low-stock thresholds, editable Parties/Departments/catalog details, and Customer directory with transaction history.
- Covers: FR-16, FR-17, FR-24, FR-25, FR-26

D-06: Dashboard, Analytics, Profit/Monthly Reports, Accounting Statements, and Exports
- Description: Period-scoped Dashboard, Analytics, Monthly and Profit reports, double-entry ledgers/vouchers/financial statements, and document/spreadsheet export across filtered views.
- Covers: FR-18, FR-19, FR-20, FR-27

D-07: Admin Settings, Receipt Printer Setup, Backup/Restore, Legacy Data Import, and Barcode Counter Controls
- Description: Shop Info and receipt printer configuration with test print, backup/download/restore with safety snapshots, validated Old Data spreadsheet import, and protected barcode counter management.
- Covers: FR-21, FR-22

6. MILESTONES AND TIMELINE

Project Start Date: [TBD]
Final Delivery Deadline: 16 December 2026

Phase 1 - Core Verification and Baseline Readiness (D-01, D-02, D-03, D-04, D-05, D-06, D-07 baseline for FR-01 to FR-22)
- Target Date: [TBD]
- Summary: Verify all existing capabilities (FR-01 through FR-22) against acceptance criteria and business rules.

Phase 2 - Access Enforcement and Operational Improvements (FR-23, FR-24, FR-25, FR-26)
- Target Date: [TBD]
- Summary: Implement strict Staff access restrictions, configurable low-stock alert thresholds, Party/Department editing, and Customer directory.

Phase 3 - Final Version Features (FR-27, FR-28, FR-29, FR-30)
- Target Date: [TBD]
- Summary: Deliver report/statement exports, Admin audit log, granular Staff permissions, and shareable digital bills/payment reminders.

Phase 4 - Final Acceptance Testing and Handover (All FR-01 through FR-30)
- Target Date: 16 December 2026
- Summary: End-to-end verification of all requirements FR-01 through FR-30 and final sign-off.

7. ROLES AND RESPONSIBILITIES

- Project Owner / Sole Developer ("Just Me"): Responsible for all implementation, verification against requirements FR-01 through FR-30, configuration validation, and final acceptance review/sign-off.
- [ASSUMPTION] Store Users (Shop Owner / Staff): If external retail store operators are onboarded later, the Shop Owner (Admin) will manage user accounts, shop/printer configuration, backups, and legacy data imports, while Staff (User) accounts will handle counter operations within configured permissions.

8. ACCEPTANCE CRITERIA

Final acceptance ("done") requires all 30 requirements (FR-01 through FR-30) to satisfy their acceptance criteria from Docs/requirements.md and comply with all Business Rules below:

- FR-01: Zero-user state exposes only initial Admin setup (username + password of at least 6 characters with confirmation); setup locks permanently once one user exists.
- FR-02: Active users log in with valid credentials; invalid credentials or deactivated accounts return a clear error; logout ends session and returns to sign-in.
- FR-03: Unique usernames and minimum 6-character passwords enforced; deactivated users cannot log in; deleting currently signed-in user, deleting last remaining user, or deactivating last active user is blocked.
- FR-04: Purchase bills support Cash/Credit, supplier fields, multiple items/sizes, common CGST/SGST/IGST %, and supplier discount % without reducing intended sale price; full upfront Credit payment saves as Cash.
- FR-05: Saving a purchase generates one unique sequential barcode per unit; barcodes are viewable per bill and printable as configurable label sheets.
- FR-06: Purchase Bills filter by Cash/Credited and date range and show full bill and payment details.
- FR-07: Admin purchase deletion succeeds only when zero units from the bill are sold; otherwise blocked with explanation; deleted bills move to Deleted Bills and leave active stock/accounting totals.
- FR-08: Unsold barcodes can be returned to supplier with reason, deducting available stock and adjusting supplier/accounting balances; Purchase Return Bills filter by date range.
- FR-09: Sale bills support barcode scan/entry and product search across regular and Old Data stock (with disambiguation prompt when needed), Cash/Online/Split/Partial payment modes, full-upfront auto-Cash conversion, and cost-price visibility toggle.
- FR-10: Discount %, discount amount, and final sale amount stay synchronized; per-item post-discount overrides work; combined discounts never produce below-zero item prices or negative totals.
- FR-11: Saved receipts display Shop Info, bill metadata, itemized prices, discounts, and payment summary, and print via configured receipt printer (when auto-print enabled) or standard print.
- FR-12: Sale Bills filter by Cash/Credited and date range and support editing date, bill number, customer info, discount, and line prices with recalculated totals and accounting entries.
- FR-13: Replace transactions process returned sold items and taken available items with optional discount, note, net price difference calculation, stock updates, and viewable Replace Bills.
- FR-14: Sales Returns work by original bill lookup (capped at sold minus previously returned quantity) or sold barcode scan/entry, restore stock, record reason, update accounting, and list under Sales Return Bills.
- FR-15: Credit Borrow views display Total Borrow, Pending Bills, Paid Today, and Overdue Bills; unpaid/partial bills past due date auto-mark Overdue; filtering, sorting, multi-mode partial/full payment entry, and payment history work accurately.
- FR-16: All Items, Stock Valuation, and Old Data Stock display all required columns with search and pagination.
- FR-17: Unique Parties and Departments can be added, viewed, and (by Admin) deleted; duplicates are rejected.
- FR-18: Dashboard switches across Today, This Week, This Month, Last Month, All Time, and Custom ranges and displays all required KPIs, charts, alerts, and summaries.
- FR-19: Analytics, Monthly Report, and Profit Report display accurate summaries, filters, sort orders, and line-by-line profit calculations.
- FR-20: Accounting supports ledger CRUD under standard groups with opening balances, manual Payment/Receipt/Contra/Journal vouchers, auto-generated Purchase/Sales vouchers, and consistent Voucher List, Ledger Statement, Day Book, Trial Balance, Balance Sheet, and Profit & Loss views.
- FR-21: Admin saves Shop Info and Printer settings (connection method, 58 mm/80 mm, auto-cut, auto-print) and successfully runs a test receipt print.
- FR-22: Admin creates, views, downloads, and restores timestamped backups (taking an automatic safety backup before restore); overwrites Old Data from validated spreadsheets (rolling back on error); updates Last Barcode counter with overlap safeguards.
- FR-23: Non-admin User accounts have delete actions, user management, and shop/printer/backup/import/barcode counter controls hidden and system-blocked with authorization errors; [ASSUMPTION] owner-only financial reports are restricted unless granted.
- FR-24: Admin can set per-item minimum stock thresholds (0 disables alerts), and items below threshold appear in Dashboard Low Stock Alerts.
- FR-25: Editing Party contact/address/GST, renaming Departments, and managing item details preserve historical bills; deleting referenced Parties/Departments warns or preserves history safely.
- FR-26: Customer directory supports searching, viewing, updating names/phones, and viewing per-customer sales, returns/exchanges, and credit balance.
- FR-27: Filtered Reports and Accounting Statements export cleanly to formatted printable documents and spreadsheet files.
- FR-28: Audit log records acting user, timestamp, and summary for specified sensitive/destructive actions and is accessible only to Admin.
- FR-29: Admin can configure per-Staff permissions for purchase price visibility, discount limits, sale bill edits, and report/accounting access.
- FR-30: Users can generate shareable digital bills/statements for any sale or credit balance.

Cross-Cutting Business Rules Verification:
All 12 Business Rules in Section 5 of Docs/requirements.md (Role Restrictions, Account Lockout Protection, Purchase Bill Immutability and Deletion Guard, Credit Auto-Settlement on Entry, Overdue Status Rule, Supplier Discount Isolation, Discount Safety Cap, Unit Barcode Uniqueness and Availability, Barcode Counter Safety, Return Quantity Limit, Legacy Old Data Validation and Safety, and Accounting Consistency) must pass without exception.

9. ASSUMPTIONS AND DEPENDENCIES

- [ASSUMPTION] Single Source of Truth: Docs/requirements.md is used as the authoritative requirements specification in place of requirements.txt.
- [ASSUMPTION] Single-Shop Scope: The application serves one retail store location; multi-branch synchronization is not required.
- [ASSUMPTION] Staff Permissions: Staff (User) accounts may edit existing Sale Bills, record Borrow payments, and create/edit Accounting Vouchers (as confirmed by the project owner), while remaining blocked from deletions, user/settings/backup/import administration, and owner-only financial reports (Profit Report, Balance Sheet, Profit & Loss) unless granted by Admin under FR-29.
- [ASSUMPTION] Out of Scope Confirmation: The exclusions in Section 4 reflect current project boundaries unless formally amended.
- Dependency - Legacy Data Format: Accurate legacy Old Data spreadsheet files matching required fields and uniqueness rules must be available for testing FR-22 and FR-09.
- Dependency - Hardware Access: A compatible 58 mm or 80 mm receipt printer and barcode scanner/label printer are available if physical print and scan verification is performed on hardware.

10. RISKS AND CONSTRAINTS

- Compressed Timeline Constraint: With the deadline set to 16 December 2026 and full scope covering FR-01 through FR-30, remaining work across FR-23 through FR-30 and full regression verification carry high schedule pressure for a single person.
- Legacy Data Integrity Risk: Malformed or duplicate rows in legacy Old Data spreadsheets can block import unless validation and rollback safeguards (FR-22) are thoroughly verified.
- Accounting and Stock Synchronization Risk: Edits to Sale Bills (FR-12), Exchanges (FR-13), Returns (FR-08, FR-14), Deletions (FR-07), and Credit Payments (FR-15) must all keep unit stock status and double-entry ledgers balanced without drift.
- Barcode Counter Overlap Risk: Improper manual adjustment of the Last Barcode counter (FR-22) could risk duplicate unit barcodes if safeguards are bypassed.
- Access Control Bypass Risk: Hiding restricted actions visually without enforcing system-level authorization checks (FR-23, FR-28, FR-29) could expose sensitive operations or financial data to Staff accounts.

11. CHANGE MANAGEMENT

Any request to add, remove, or modify requirements (including items in Section 4 Out of Scope or changes to FR-01 through FR-30) must follow these steps:
1. Document the proposed change, affected requirement IDs, and reason in writing.
2. Assess the impact on the 16 December 2026 deadline, deliverables, and existing business rules.
3. Approve the updated scope and adjust Docs/requirements.md and this SOW (including target dates if needed) before implementing the change.

12. SIGN-OFF

Project Owner / Developer:
Name: _______________________________
Role: _______________________________
Signature: __________________________
Date: _______________________________

Client / Business Representative (if applicable):
Name: _______________________________
Role: _______________________________
Signature: __________________________
Date: _______________________________
