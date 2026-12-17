# Business Management & Point-of-Sale System — Requirements

## 1. Purpose

The Business Management & Point-of-Sale (POS) application enables a retail shop owner (such as a garment or general retail store) and their staff to manage day-to-day store operations in one place. It replaces manual registers and disconnected spreadsheets by tracking supplier purchases, unit-level barcodes, legacy ("Old Data") inventory, customer sales, returns, exchanges, credit ("borrow") payables and receivables, business profitability reports, and double-entry accounting statements.

---

## 2. Users

| User Role | Description | Capabilities |
| :--- | :--- | :--- |
| **Shop Owner (Admin)** | The business owner or primary administrator responsible for full operations, finances, configuration, and staff access. | Full access to all features: first-time account setup, user management, shop & printer settings, data backup/export/restore, legacy stock import, barcode counter adjustments, deleting eligible records, managing parties/departments/items, viewing all financial/profit/accounting reports, and performing all daily purchase, sale, return, exchange, and payment operations. |
| **Staff (User)** | Counter or store staff handling day-to-day billing and stock intake (`[ASSUMPTION]` restricted permissions to be enforced in the final version). | Can log in and perform daily operational entries: record cash/credit sales, exchanges, and sales returns; record purchases and purchase returns; look up items, barcodes, and stock availability; record bill payments (`[ASSUMPTION]` if permitted by owner); and print receipts/barcodes. **Cannot** delete any record, create or manage users, or view/change any system, shop, printer, backup, or data-import settings. |

---

## 3. Features

### 3.1 Currently Available

#### Authentication & User Management
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-01** | The system shall require first-time Admin account creation before any other action when no user accounts exist. | Must | - When zero users exist, only the initial Admin setup prompt is accessible.<br>- Setup requires a username and a password of at least 6 characters with confirmation.<br>- Once one user exists, initial setup can no longer be run. |
| **FR-02** | The user can log in with a username and password and log out of their session. | Must | - Valid active credentials grant access to the application.<br>- Invalid credentials or deactivated accounts are rejected with a clear error message.<br>- Logging out ends the session and returns to the sign-in screen. |
| **FR-03** | The Admin can create, edit, activate/deactivate, reset passwords for, and delete user accounts. | Must | - Usernames must be unique and passwords must be at least 6 characters.<br>- Deactivated users cannot log in.<br>- The system blocks deactivating the last active user, deleting the last remaining user, or deleting the currently signed-in user. |

#### Purchases, Suppliers & Barcode Generation
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-04** | The user can record a Cash or Credit purchase bill with supplier details, multiple line items, sizes, taxes, and supplier discount. | Must | - Supports Party name, date, optional contact number, invoice number, address, and GST number.<br>- Credit purchases accept an optional upfront paid amount and due date; paying the full total upfront automatically records the bill as a Cash purchase.<br>- Supports multiple items and multiple sizes per item within one bill.<br>- Applies common CGST, SGST, and IGST percentages across items.<br>- Supplier discount percentage reduces the purchase cost and amount payable without lowering the item's intended sale price. |
| **FR-05** | The system shall generate a unique sequential barcode for every physical unit purchased and allow printing barcode labels. | Must | - Saving a purchase generates one unique barcode per unit of quantity.<br>- Users can view barcodes for the just-saved bill or any past purchase bill.<br>- Users can generate printable barcode label sheets with configurable grid size and optional shop name, item name, size, and price. |
| **FR-06** | The user can view date-wise Purchase Bills (filtered by Cash or Credited) and inspect bill line items. | Must | - Bills can be filtered by payment type (Cash / Credited) and date range.<br>- Selecting a bill displays its supplier details, items, quantities, rates, taxes, and payment status. |
| **FR-07** | The Admin can delete an eligible purchase bill. | Must | - Deletion succeeds only if zero units from that bill have been sold.<br>- If any unit has been sold, deletion is blocked with an explanation.<br>- Deleted purchase bills are removed from active stock and accounting totals and appear under Deleted Bills. |
| **FR-08** | The user can record Purchase Returns to suppliers by barcode and view Purchase Return Bills. | Must | - Users can enter or scan barcodes of unsold purchased units to return them to the supplier with a return reason.<br>- Saving a purchase return deducts returned units from available stock and adjusts supplier/accounting balances.<br>- Purchase Return Bills can be listed and filtered by date range. |

#### Sales, Billing, Exchanges & Returns
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-09** | The user can create a Sale bill by scanning barcodes, entering barcodes, or searching products by name, with optional customer details. | Must | - Supports Cash, Online, Split (Cash + Online), and Partial (Credit) payment modes.<br>- Partial sales accept an optional upfront payment and due date; paying the full amount upfront saves the sale as Cash.<br>- Supports selling both newly purchased stock and legacy ("Old Data") stock in the same bill.<br>- When an Old Data item code matches multiple sizes or prices, the system prompts the user to select the exact item.<br>- Users can optionally toggle visibility of purchase cost prices during billing. |
| **FR-10** | The user can apply bill-level discounts using percentage presets, a custom percentage, a target sale amount, or per-item price overrides. | Must | - Discount percentage, discount amount, and final sale amount stay synchronized.<br>- Users can adjust the post-discount price of individual line items before saving.<br>- Combined discounts cannot reduce item prices below zero or invert totals. |
| **FR-11** | The user can view and print a Sale Receipt immediately after saving a sale or from saved Sale Bills. | Must | - Displays configured Shop Info (name, phone, address, GST number, footer note), bill number, date, itemized prices, discounts, and payment summary.<br>- Prints automatically to a configured receipt printer when enabled, or via standard print otherwise. |
| **FR-12** | The user can view, filter, and edit existing Sale Bills. | Should | - Sale Bills can be filtered by Cash/Credited mode and date range.<br>- Users can update bill date, bill number, customer name/phone, discount, and line prices, with totals and accounting entries updated accordingly. |
| **FR-13** | The user can process customer item Exchanges ("Replace") in a single transaction. | Must | - Users add previously sold item(s) being returned and available item(s) being taken, with optional discount on the new items and a note.<br>- The system calculates the net price difference (payable by customer or refundable/credited).<br>- Returned units are restored to available stock, new units are marked sold, and Replace Bills are recorded and viewable. |
| **FR-14** | The user can process Sales Returns by looking up an original bill or scanning sold barcodes, and view Sales Return Bills. | Must | - Bill lookup finds past sales by bill number or customer name and allows selecting items and return quantities up to the sold quantity.<br>- Barcode mode accepts scanned or entered sold barcodes.<br>- Saving a return restores stock availability, records the return reason, updates financial/accounting records, and lists the bill under Sales Return Bills. |

#### Credit ("Borrow") Payables & Receivables
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-15** | The user can track pending, partial, paid, and overdue credit bills for both Purchases (Payables) and Sales (Receivables) and record subsequent payments. | Must | - Displays summary metrics: Total Borrow, Pending Bills count, Paid Today, and Overdue Bills count.<br>- Bills past their due date with an unpaid balance automatically show as Overdue.<br>- Users can filter by search term, date preset/range, and status, and sort by date or amount.<br>- Users can record full or partial payments (Cash, UPI, Bank, Card, or Other) with payment date, reference number, and notes, and view payment history. |

#### Inventory, Legacy Stock, Parties & Departments
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-16** | The user can view the All Items catalog, Stock Valuation, and Old Data Stock lists with search and pagination. | Must | - All Items displays item name, size, department, purchased stock, sold quantity, remaining stock, and projected margin.<br>- Stock Valuation displays total items, total stock value, stock quantity, average buy rate, and valuation per item.<br>- Old Data Stock displays imported legacy items with unique ID, item code, barcode, size, purchase MRP, sale MRP, remaining quantity, sold quantity, return count, and stock value. |
| **FR-17** | The user can add, view, and (for Admin) delete supplier Parties and product Departments. | Must | - Parties store unique party name, contact number, address, and GST number.<br>- Departments store unique category names for organizing items.<br>- Duplicate party or department names are rejected. |

#### Dashboard, Reports & Accounting
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-18** | The user can view a Business Dashboard with quick-action shortcuts, period-scoped KPIs, charts, stock alerts, and recent activity. | Should | - Supports switching periods: Today, This Week, This Month, Last Month, All Time, and Custom date range.<br>- Displays period Sales, Purchases, Profit, Cash Sales, Credit Sales, Credit Purchases, All-Time Receivables/Payables, Stock Qty, and Stock Value.<br>- Displays Sales vs Purchases trend, Monthly Profit chart, Payment Mode breakdown, Top Selling Products, Stock Summary, Low Stock Alerts, Recent Activities/Purchases/Sales, and Today's Business Summary. |
| **FR-19** | The user can view consolidated Analytics, Monthly Reports, and Profit Reports. | Must | - Analytics provides Purchase and Sale summary metrics and browsable lists for Purchase Bills, Sale Bills, Replace Bills, Sold Items, and Deleted Bills, filterable by period, party/customer, bill number, product, payment mode, and sort order.<br>- Monthly Report shows Purchases, Sales, Profit, and Items Sold per month for a selected year.<br>- Profit Report shows Total Purchases, Total Sales, Total Profit, Profit Margin %, and line-by-line profit for a selected date range. |
| **FR-20** | The user can manage Accounting Ledgers, record Vouchers, and view double-entry financial statements. | Must | - Users can create, edit, and delete ledgers under standard account groups with opening balances (Debit/Credit) and contact/tax details.<br>- Supports creating, viewing, and editing Payment, Receipt, Contra, and Journal vouchers, alongside auto-generated Purchase and Sales vouchers.<br>- Provides filterable Voucher List, Ledger Statement, Day Book, Trial Balance, Balance Sheet, and Profit & Loss statements. |

#### Settings, Backup & Hardware Configuration
| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-21** | The Admin can configure Shop Info and Receipt Printer settings and run a test print. | Must | - Shop Info saves shop name, phone, address, GST number, and receipt footer note.<br>- Printer settings support selecting connection method, paper width (58 mm or 80 mm), auto-cut, and enabling/disabling automatic printing on sale save, plus printing a test receipt. |
| **FR-22** | The Admin can create, download, export, and restore full system backups, import legacy Old Data spreadsheets, and adjust the barcode counter. | Must | - Admins can create timestamped backups, view saved backups, download a full backup, and restore from a backup file (with an automatic safety backup taken prior to overwrite).<br>- Admins can overwrite Old Data from a validated spreadsheet file (automatic rollback if validation fails) and view the current row count.<br>- Admins can update the Last Barcode counter, with confirmation/safeguards preventing accidental overlap with already-used barcodes. |

---

### 3.2 Needs Improvement

| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-23** | The system shall strictly enforce role-based access control so non-admin Staff (`User`) accounts cannot delete records, create users, or change settings. | Must | - When logged in as a `User`, all delete actions (purchase bills, parties, departments, ledgers, users, etc.), User Management, Shop/Printer Settings, Backup/Export/Restore, Legacy Data Import, and Barcode Counter changes are hidden and blocked at the system level.<br>- Attempting a restricted action directly returns an authorization error.<br>- `[ASSUMPTION]` Staff (`User`) accounts are also restricted from viewing sensitive owner-only financial reports (Profit Report, Balance Sheet, Profit & Loss) unless explicitly granted. |
| **FR-24** | The Admin can configure minimum stock alert thresholds per item so Low Stock Alerts are actively manageable. | Should | - An Admin can set and update a minimum stock quantity on any item.<br>- When remaining stock drops below the configured threshold, the item appears in the Dashboard Low Stock Alert list.<br>- Setting the threshold to zero disables low-stock alerts for that item. |
| **FR-25** | The user can edit existing Party and Department details (and Admin can manage item catalog details) without deleting and recreating them. | Should | - Users can update a Party's phone, address, or GST number or rename a Department without losing linked historical bills.<br>- Deleting a Party or Department that is referenced by existing bills is either prevented with a clear warning or safely preserved in historical bills. |
| **FR-26** | The user can manage a dedicated Customer directory and view per-customer purchase, return, and credit history. | Should | - Users can search, view, and update customer names and phone numbers.<br>- Selecting a customer displays their past sale bills, return/exchange bills, and outstanding credit balance. |

---

### 3.3 Planned for Final Version

| ID | Requirement | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-27** | The user can export Reports and Accounting Statements to printable/downloadable document and spreadsheet formats. | Should | - Analytics bills, Profit Reports, Monthly Reports, Borrow lists, Ledger Statements, Trial Balance, Balance Sheet, and Profit & Loss can be exported as formatted printable documents and spreadsheet files reflecting the currently applied filters. |
| **FR-28** | The system shall maintain an audit log of sensitive and destructive actions. | Could | - Every bill creation, bill edit, bill deletion, payment entry, user role change, backup restore, and legacy data overwrite records the acting user, timestamp, and summary of the change.<br>- Only the Admin can view the audit log. |
| **FR-29** | The system shall support granular per-module permissions for Staff accounts configurable by the Admin. | Could | - The Admin can choose whether individual Staff users can view purchase prices, apply discounts above a limit, edit sale bills, or view reports/accounting statements. |
| **FR-30** | The system shall support exporting/sharing customer bills and payment reminders directly via digital channels (e.g., downloadable PDF invoice). | Could | - Users can generate a shareable digital bill/statement for any sale or credit balance. |

---

## 4. User Flows

### Flow 1: First-Time Setup & Login
1. User opens the application when no accounts exist.
2. System prompts to create the first **Admin** account (username, password, confirm password).
3. Admin submits the form → system creates the Admin account and signs them in to the Dashboard.
4. On subsequent visits, user enters username and password → system validates active status and opens the workspace according to their role.

### Flow 2: Purchase Intake & Barcode Printing
1. User opens **Purchases → New Purchase** and selects **Cash** or **Credit** mode.
2. User enters or selects the Party (supplier), date, optional invoice/contact/GST details (and optional advance paid / due date for Credit).
3. User adds one or more items with department, size(s), quantity, buy price, and margin/sell price, plus optional GST rates and supplier discount %.
4. User saves the purchase → system updates stock quantities, creates unique barcodes for every unit, records supplier payable (if Credit), posts accounting entries, and displays the generated barcodes.
5. User clicks **Print Barcodes** → system generates a printable barcode label sheet.

### Flow 3: Point-of-Sale Billing & Receipt Printing
1. User opens **Sales → New Sale**, optionally enters customer name/phone, selects date and Payment Mode (`Cash`, `Online`, `Split`, or `Partial`), and uses auto-generated or custom bill number.
2. User scans unit barcodes, types a barcode, or searches by product name (selecting from regular stock or Old Data stock, resolving multiple matches if prompted).
3. User optionally applies a discount (% preset, custom %, target sale amount, or per-item price adjustment).
4. User clicks **Save Sale** → system deducts sold stock, marks scanned barcodes as sold, records payment/credit balance, posts accounting entries, and displays/prints the receipt.

### Flow 4: Customer Exchange ("Replace") & Returns
- **Exchange**: User opens **Sales → Replace / Exchange**, scans/selects the sold item(s) returned by the customer and the new available item(s) taken, applies any discount on new items, reviews the price difference, adds an optional note, and saves → stock and accounting update automatically.
- **Sales Return**: User opens **Sales → Sales Return**, finds the original bill or scans the sold barcode(s), selects items/quantities to return, enters a reason, and saves → stock is restored and a Sales Return Bill is created.
- **Purchase Return**: User opens **Purchases → Purchase Return**, scans/enters barcodes of unsold stock returning to the supplier, enters a reason, and saves → stock and supplier balances update.

### Flow 5: Credit ("Borrow") Payment Collection & Settlement
1. User opens **Purchases → Borrow** (for supplier payables) or **Sales → Borrow** (for customer receivables).
2. User reviews summary totals (including Overdue bills) and filters/searches for the target bill.
3. User selects **Record Payment**, enters the amount, date, payment mode, optional reference/notes, and saves → bill paid/remaining balance updates, status transitions (`Pending` → `Partial` → `Paid`), and accounting entries update.

### Flow 6: Admin Backup, Legacy Stock Import & User Management
1. Admin opens **Settings**.
2. To back up or restore: Admin creates a backup, downloads a full backup, or uploads a backup file to restore (system takes a safety backup first).
3. To update legacy stock: Admin uploads a formatted spreadsheet under **Import Old Data** → system validates structure and uniqueness, saves a safety backup, and replaces the Old Data stock.
4. To manage staff: Admin adds a user with the `User` role, resets passwords, or toggles active status.

---

## 5. Business Rules

1. **Role Restrictions**: Non-admin `User` accounts must never be allowed to delete any record, create or modify user accounts, or change any application, shop, printer, backup, or data-import settings.
2. **Account Lockout Protection**: The system must always retain at least one active user account; a user cannot delete their own active session account, delete the last remaining user, or deactivate the only active user.
3. **Purchase Bill Immutability & Deletion Guard**: Existing purchase bills cannot be edited directly. Only an Admin may delete a purchase bill, and only if zero units from that bill have been sold.
4. **Credit Auto-Settlement on Entry**: On both Credit Purchases and Partial Sales, if the upfront amount paid equals the full bill total, the transaction is automatically recorded as a fully paid Cash transaction rather than Credit.
5. **Overdue Status Rule**: Any unpaid or partially paid credit bill with a due date earlier than the current date must automatically be classified as **Overdue**.
6. **Supplier Discount Isolation**: A supplier discount on a purchase reduces only the purchase cost and supplier payable; it must not alter the item's intended retail selling price.
7. **Discount Safety Cap**: Combined discounts on a sale line item must never reduce the effective selling price below zero or produce negative totals.
8. **Unit Barcode Uniqueness & Availability**: Each unit generated from a purchase receives a unique barcode. Only available (unsold, non-returned, non-deleted) units can be sold or returned to a supplier; only sold units can be returned or exchanged by a customer.
9. **Barcode Counter Safety**: The sequential barcode counter cannot be set below the highest barcode already assigned to purchased stock unless explicitly confirmed to override.
10. **Return Quantity Limit**: A customer return against an original sale bill cannot exceed the originally sold quantity minus any previously returned quantity for that item.
11. **Legacy Old Data Validation & Safety**: Importing replacement legacy Old Data must validate all required fields and uniqueness rules before replacing existing records; on any validation error, existing legacy stock must remain unchanged.
12. **Accounting Consistency**: Every purchase, sale, return, exchange, and credit bill payment must automatically produce balanced accounting entries so ledgers, Day Book, Trial Balance, Profit & Loss, and Balance Sheet remain consistent.

---

## 6. Out of Scope

*No explicit exclusions were specified by the product owner.* (`[ASSUMPTION]` Based on the single-shop scope, the following are not included unless requested later: public customer-facing e-commerce storefront, employee payroll/attendance management, direct government GST portal e-filing, and multi-branch cloud synchronization.)

---

## 7. Open Questions

1. **Staff (`User`) Edit & Payment Permissions**: Should `User` accounts be allowed to edit existing Sale Bills, record Borrow (credit) payments, or create/edit Accounting Vouchers, or should those be Admin-only? A. yes