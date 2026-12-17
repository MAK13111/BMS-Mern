# BMS — UI/UX Design System & Screen Specification (`DESIGN.md`)

**Project:** BMS (Business Management and Point-of-Sale System)  
**Scope Source of Truth:** [Docs/requirements.md](Docs/requirements.md) (`FR-01`–`FR-30` and Business Rules `1`–`12`), [Docs/SOW.txt](Docs/SOW.txt)  
**Visual System:** Vastraa BMS Calm Emerald Retail System (`#0F7A68` primary, `#F4F6F2` warm canvas, `#FFFFFF` accordion sidebar & card surfaces)  
**Target Counter Device:** Desktop (`>=1280px` primary), with Tablet (`768px–1023px`) and Mobile (`375px–767px`) layouts  
**Locale & Currency:** English (`en-IN`), Indian Rupee (`₹1,23,456.00`)  
**Default Theme:** Light Mode (`[data-theme="light"]`, white accordion sidebar `[data-sidebar="light"]`) with Tailwind CSS v4 + Radix UI primitives + Recharts + `Manrope Variable` & `JetBrains Mono Variable` typography.

---

## 1. Design Principles

1. **Counter Speed Over Visual Flourish:** The New Sale (POS) and Return/Exchange flows prioritize barcode-scanner focus, keyboard navigation, and minimum clicks so a cashier can complete a sale in under 10 seconds without touching a mouse.
2. **Unambiguous Financial & Numeric Precision:** Every monetary value (`₹`), quantity, tax rate, and discount percentage uses `tabular-nums` alignment, right-aligned table columns, and Indian digit grouping (`en-IN`, 2 decimal places) so columns scan vertically without misreading digits.
3. **Safe, Reversible-First Destructive Guardrails:** Deletions (`FR-07`, `FR-17`, `FR-25`), backup restores, legacy spreadsheet overwrites, and barcode counter overrides (`FR-22`) require explicit consequence summaries, clear blocking explanations when ineligible, and high-friction confirmation dialogs.
4. **Role-Strict Interface Boundaries:** Staff (`User`) accounts never see Admin-only settings, deletion controls, or audit logs; restricted modules are both hidden from navigation and guarded with clear authorization states (`FR-23`, `FR-29`).
5. **Dual-Density Hierarchy (Calm Overview, Dense Operations):** Following the WebWork reference, the Dashboard and Settings use calm `12px`-radius cards with `20px–24px` breathing room, while POS billing, Inventory, and Accounting ledgers use compact `40px` rows and `12px–16px` gutters to maximize visible line items without scrolling.
6. **Color + Shape Redundancy:** Statuses (`Paid`, `Partial`, `Pending`, `Overdue`), validation errors, and chart series always pair color with text labels, icons, or distinct line/stroke patterns—never color alone.
7. **Print-First Document Integrity:** Thermal receipts (`80 mm` default, `58 mm` compact), `A4` barcode label sheets, and `A4` exported reports/statements are first-class layouts designed for crisp monochrome printing without background ink waste.

---

## 2. Reference Analysis & Skill Conflict Resolutions

### 2.1 Reference Inspection Findings (`app.webwork-tracker.com`)
Live inspection of `https://app.webwork-tracker.com/app/dashboard`, `/reports/*`, `/tasks`, `/projects`, `/contracts`, and `/settings/appearance` revealed:
- **Native Theme Configuration:** Light Mode canvas (`#F8F8FB`), crisp white cards (`#FFFFFF`), off-white top bar (`#FAFAFC`), and a deep indigo-black dark sidebar (`#0D0A1E`, `data-sidebar="dark"`), alongside a full native Dark Mode (`#111027` canvas, `#16152B` / `#231D3E` surfaces, `#E7E9F2` text). *(Note: Browser-extension dark filters observed in screenshots closely match this native Dark Mode contrast.)*
- **Shell Proportions:** Fixed `250px` collapsible sidebar (`64px` collapsed rail), fixed `52px` top bar with global `Ctrl+K` search and `+` quick-create menu, `24px` horizontal content padding, and flat `1px`-bordered cards (`#DDDDEB` light / `#231D3E` dark) with minimal shadows.
- **Navigation & Filter Patterns:** Uppercase sidebar section headers (`~11px`), collapsible accordion submenus, underline tabs (`2px solid #755AFA` active indicator with `2px × 16px` vertical dividers), inline filter-chip bars (`32px–34px`), and `38px` inputs/date-range pickers.
- **Data Tables & Empty States:** `42px` sticky table headers (`#FAFAFC` light / `#16152B` dark), `12px` cell padding, inline controls inside table cells (seen in Contracts), and centered icon + 1–2 line instructional copy + action button for empty widgets.

### 2.2 What We Borrow vs. What We Change for BMS

| Aspect | Borrowed from WebWork Reference | Adapted / Changed for BMS Retail POS |
| :--- | :--- | :--- |
| **App Shell** | `250px` collapsible dark sidebar (`#0D0A1E`), `52px` fixed light/dark top bar, `24px` content gutter | Replace SaaS workspace switcher/upgrade CTA/onboarding banner with Shop Name badge, `Ctrl+K` global lookup, `+` quick-action menu (New Sale, New Purchase, Record Payment, New Voucher), Theme Toggle, Low-Stock Alert Bell, and User Role menu |
| **Color System** | `#755AFA` primary violet, `#F8F8FB` / `#111027` canvases, `#DDDDEB` / `#231D3E` borders, 8-color Nivo chart palette | Remove `#755AFA -> #FF408F` AI gradient; map `#0AAF7E` / `#EF4046` / `#F2A516` strictly to retail financial semantics (`Paid`, `Partial`, `Pending`, `Overdue`, Profit/Loss) |
| **Dashboard Grid** | Top summary row + compact 4-column metric strip + 2-column chart/widget grid | Remove promo/trial/review/social cards; dedicate top strip to Period Selector + Quick Actions + Business KPIs (`FR-18`) and 2-column grid to Sales vs Purchases, Monthly Profit, Payment Mix, Top Products, Low Stock Alerts, and Recent Activity |
| **Tables & Forms** | `42px` sticky headers, filter chips, underline tabs, `38px` controls | Tighten POS line-item and accounting ledger rows to `40px` height (`8px` input/row spacing); add keyboard-first barcode scan bar and inline synchronized discount/payment panels |
| **Branding** | Simple geometric icon + wordmark in top-left sidebar | Replace WebWork branding with custom `BMS` geometric monogram + `BMS` wordmark (`[ASSUMPTION]`) |

### 2.3 UI/UX Pro Max vs. Reference Conflicts (Resolutions)
1. **`[ASSUMPTION]` Primary Brand Color:** UI/UX Pro Max (`products.csv` / `colors.csv`) recommends Trust Blue (`#2563EB`) or Emerald (`#059669`) for financial/POS dashboards, whereas WebWork uses Electric Violet (`#755AFA`). **Resolution:** Keep WebWork's `#755AFA` (`hover #6449E5`) as the primary brand/interactive accent and enforce UI/UX Pro Max's semantic Emerald (`#0AAF7E` / `#017F37`) and Red (`#EF4046` / `#C42F2F`) strictly for financial gains, losses, and status badges.
2. **`[ASSUMPTION]` Typography Pairing:** WebWork uses `Poppins` throughout; UI/UX Pro Max (`Minimal Swiss` / `Financial Trust`) recommends `Inter` or `IBM Plex Sans` for dense tabular numerals. **Resolution (Hybrid):** Use `Poppins` for page/card headings and sidebar navigation, `Inter` with `font-variant-numeric: tabular-nums` for body text, data tables, POS line items, and INR amounts, and monospace for barcodes, bill numbers, and thermal receipts.
3. **`[ASSUMPTION]` Sidebar Theme in Light Mode:** WebWork pairs a dark sidebar (`#0D0A1E`) with a light canvas (`#F8F8FB`), whereas UI/UX Pro Max *Minimalism & Swiss Style* pairs a light sidebar (`#FFFFFF`) with a light canvas. **Resolution:** Adopt WebWork's dark sidebar (`#0D0A1E`) by default in Light Mode (strong visual anchor for counter staff) while defining an optional `--sidebar-*` light token set.
4. **`[ASSUMPTION]` Layout Density:** WebWork uses `12px–16px` radii and `20px–24px` padding; UI/UX Pro Max (`--density 8`) uses `8px` radii and `12px–16px` padding. **Resolution (Hybrid):** Use `12px` radius and `20px` padding on Dashboard/Settings cards, and `8px` radius, `16px` panel padding, and `40px` table rows on POS, Inventory, and Accounting screens.

---

## 3. Design Tokens

All tokens are framework-agnostic CSS custom properties. Components must reference semantic tokens only (never raw hex values).

### 3.1 Color Tokens — Light Mode (Default: `:root`, `[data-theme="light"]`)

```css
:root,
[data-theme="light"] {
  /* Brand & Primary Interactive */
  --color-primary: #0f7a68;
  --color-primary-hover: #0d6256;
  --color-primary-active: #0f4f46;
  --color-primary-disabled: #b4e2d6;
  --color-primary-soft: rgba(15, 122, 104, 0.10);
  --color-primary-contrast: #ffffff;

  /* Secondary & Neutrals */
  --color-secondary: #697a75;
  --color-secondary-hover: #30443f;
  --color-secondary-contrast: #ffffff;

  /* Surfaces & Canvas */
  --color-bg-canvas: #f4f6f2;
  --color-bg-surface: #ffffff;
  --color-bg-surface-subtle: #fafbf9;
  --color-bg-tile: #eff8f5;
  --color-bg-topbar: rgba(255, 255, 255, 0.88);
  --color-bg-table-header: #fafbf9;
  --color-bg-row-hover: #fafbf9;
  --color-bg-selected: #eff8f5;
  --color-bg-disabled-row: rgba(15, 122, 104, 0.05);
  --color-bg-backdrop: rgba(19, 35, 31, 0.45);

  /* Borders & Dividers */
  --color-border-subtle: #e3e8e3;
  --color-border-card: #e3e8e3;
  --color-border-control: #e3e8e3;
  --color-border-control-hover: #cfd8d2;
  --color-border-checkbox: #cfd8d2;
  --color-focus-ring: #0f7a68;

  /* Text Hierarchy */
  --color-text-primary: #13231f;
  --color-text-secondary: #30443f;
  --color-text-muted: #697a75;
  --color-text-tertiary: #697a75;
  --color-text-decorative: #94a39e;

  /* Semantic Feedback */
  --color-success: #0AAF7E;
  --color-success-text: #017F37;      /* Contrast vs #E6F7EE: 4.8:1 */
  --color-success-bg: #E6F7EE;
  --color-success-border: #A7E7C6;

  --color-warning: #F2A516;
  --color-warning-text: #9A6200;      /* Contrast vs #FFF4E0: 4.7:1 */
  --color-warning-bg: #FFF4E0;
  --color-warning-border: #F8D58A;

  --color-danger: #EF4046;
  --color-danger-hover: #E5272E;
  --color-danger-text: #C42F2F;       /* Contrast vs #FDE3E5: 4.8:1 */
  --color-danger-bg: #FDE3E5;
  --color-danger-border: #F7B3B7;

  --color-info: #128DF0;
  --color-info-text: #1D4ED8;         /* Contrast vs #E6EFFF: 5.9:1 */
  --color-info-bg: #E6EFFF;
  --color-info-border: #B5D0FC;

  /* Borrow & Bill Status Tokens */
  --status-paid-bg: #E6F7EE;
  --status-paid-text: #017F37;
  --status-paid-border: #A7E7C6;

  --status-partial-bg: #E6EFFF;
  --status-partial-text: #1D4ED8;
  --status-partial-border: #B5D0FC;

  --status-pending-bg: #FFF4E0;
  --status-pending-text: #9A6200;
  --status-pending-border: #F8D58A;

  --status-overdue-bg: #FDE3E5;
  --status-overdue-text: #C42F2F;
  --status-overdue-border: #F7B3B7;

  /* Chart Palette (Ordered 1-8) */
  --chart-1: #755AFA;  /* Sales / Primary */
  --chart-2: #14C7A0;  /* Profit / Cash */
  --chart-3: #128DF0;  /* Online / UPI */
  --chart-4: #F5B800;  /* Partial / Pending */
  --chart-5: #0FC7FF;  /* Purchases / Secondary */
  --chart-6: #F27A24;  /* Split / Category */
  --chart-7: #EC2CD1;  /* Category Accent */
  --chart-8: #EF585D;  /* Returns / Overdue */

  /* Scrollbar & Skeleton */
  --color-scroll-thumb: #C8CCDE;
  --color-scroll-thumb-hover: #A8ADC0;
  --color-skeleton-base: #E6E7F0;
  --color-skeleton-highlight: #F2F3F8;
}
```

### 3.2 Color Tokens — Dark Mode (`[data-theme="dark"]`)

```css
[data-theme="dark"] {
  --color-primary: #8270FF;           /* Brightened slightly for dark contrast */
  --color-primary-hover: #755AFA;
  --color-primary-active: #6449E5;
  --color-primary-disabled: #3D3573;
  --color-primary-soft: rgba(130, 112, 255, 0.16);
  --color-primary-contrast: #FFFFFF;

  --color-secondary: #8A88A2;
  --color-secondary-hover: #A9A7BF;
  --color-secondary-contrast: #111027;

  /* Surfaces & Canvas (from WebWork native Dark Mode) */
  --color-bg-canvas: #111027;
  --color-bg-surface: #16152B;
  --color-bg-surface-subtle: #1A1833;
  --color-bg-tile: #231D3E;
  --color-bg-topbar: #111027;
  --color-bg-table-header: #1A1833;
  --color-bg-row-hover: #231D3E;
  --color-bg-selected: #2A234B;
  --color-bg-disabled-row: rgba(130, 112, 255, 0.08);
  --color-bg-backdrop: rgba(8, 7, 18, 0.72);

  /* Borders & Dividers */
  --color-border-subtle: #231D3E;
  --color-border-card: #2A244A;
  --color-border-control: #5E5B74;
  --color-border-control-hover: #7C7896;
  --color-border-checkbox: #5E5B74;
  --color-focus-ring: #9B8CFF;

  /* Text Hierarchy (contrast >= 4.5:1 on #16152B and #111027) */
  --color-text-primary: #E7E9F2;      /* Contrast vs #16152B: 14.3:1 */
  --color-text-secondary: #A6A4BE;    /* Contrast vs #16152B: 6.9:1 */
  --color-text-muted: #9090A7;        /* Contrast vs #16152B: 5.2:1 */
  --color-text-tertiary: #8A88A2;     /* Contrast vs #16152B: 4.8:1 */
  --color-text-decorative: #5E5B74;

  /* Semantic Feedback */
  --color-success: #16CF96;
  --color-success-text: #34D399;
  --color-success-bg: rgba(16, 207, 150, 0.14);
  --color-success-border: rgba(52, 211, 153, 0.32);

  --color-warning: #EBB552;
  --color-warning-text: #FBBF24;
  --color-warning-bg: rgba(229, 168, 59, 0.14);
  --color-warning-border: rgba(251, 191, 36, 0.32);

  --color-danger: #EF585D;
  --color-danger-hover: #EF4046;
  --color-danger-text: #F87171;
  --color-danger-bg: rgba(220, 38, 38, 0.16);
  --color-danger-border: rgba(248, 113, 113, 0.35);

  --color-info: #50A5F1;
  --color-info-text: #7DA2F2;
  --color-info-bg: rgba(29, 78, 216, 0.22);
  --color-info-border: rgba(125, 162, 242, 0.35);

  /* Borrow & Bill Status Tokens */
  --status-paid-bg: rgba(16, 207, 150, 0.14);
  --status-paid-text: #34D399;
  --status-paid-border: rgba(52, 211, 153, 0.32);

  --status-partial-bg: rgba(29, 78, 216, 0.22);
  --status-partial-text: #7DA2F2;
  --status-partial-border: rgba(125, 162, 242, 0.35);

  --status-pending-bg: rgba(229, 168, 59, 0.14);
  --status-pending-text: #FBBF24;
  --status-pending-border: rgba(251, 191, 36, 0.32);

  --status-overdue-bg: rgba(220, 38, 38, 0.16);
  --status-overdue-text: #F87171;
  --status-overdue-border: rgba(248, 113, 113, 0.35);

  /* Scrollbar & Skeleton */
  --color-scroll-thumb: #3A355C;
  --color-scroll-thumb-hover: #524B7D;
  --color-skeleton-base: #1E1C38;
  --color-skeleton-highlight: #29264A;
}
```

### 3.3 Sidebar Tokens (Dark Sidebar Default in Both Modes)

```css
:root,
[data-sidebar="dark"] {
  --sidebar-bg: #0D0A1E;
  --sidebar-hover-bg: #16152B;
  --sidebar-active-bg: #231D3E;
  --sidebar-active-indicator: #755AFA;
  --sidebar-border: #1C1836;
  --sidebar-text: #C7C6D9;
  --sidebar-text-active: #FFFFFF;
  --sidebar-group-label: #7E7C99;
}

[data-sidebar="light"] {
  --sidebar-bg: #FFFFFF;
  --sidebar-hover-bg: #F2F2F7;
  --sidebar-active-bg: #EDEDF7;
  --sidebar-active-indicator: #755AFA;
  --sidebar-border: #EDEDF7;
  --sidebar-text: #606078;
  --sidebar-text-active: #1C1B24;
  --sidebar-group-label: #75758F;
}
```

### 3.4 Typography Tokens

```css
:root {
  --font-heading: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-body: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-mono: 'SFMono-Regular', Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;

  /* Size Scale */
  --text-2xs: 0.6875rem;   /* 11px — Sidebar group headers, micro badges */
  --text-xs: 0.75rem;      /* 12px — Compact labels, table meta, helper text */
  --text-sm: 0.8125rem;    /* 13px — Dense table cells, filter chips, sidebar sub-items */
  --text-base: 0.875rem;   /* 14px — Default body, inputs, buttons, table headers */
  --text-md: 1rem;         /* 16px — Card titles, section headings */
  --text-lg: 1.25rem;      /* 20px — Page H1 title, modal titles */
  --text-xl: 1.5rem;       /* 24px — Standard KPI values */
  --text-2xl: 1.75rem;     /* 28px — POS Grand Total payable */

  /* Weights */
  --font-regular: 400;
  --font-medium: 500;
  --font-semibold: 600;
  --font-bold: 700;

  /* Line Heights */
  --lh-tight: 1.2;         /* 24px for 20px H1 */
  --lh-snug: 1.35;         /* Compact table rows & KPI labels */
  --lh-normal: 1.5;        /* 21px for 14px body */
  --lh-relaxed: 1.6;       /* Modal & alert descriptions */

  /* Numeric Alignment */
  --num-variant: tabular-nums;
}
```

**Tabular Numerals Rule:** Every `₹` amount, quantity, stock count, GST `%`, discount `%`, barcode string, and bill number MUST apply `font-variant-numeric: tabular-nums;`.

### 3.5 Spacing, Radius, Shadows, Borders, Z-Index & Motion Tokens

```css
:root {
  /* 4px Base Spacing Scale */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  /* Semantic Layout Spacing */
  --shell-sidebar-width: 250px;
  --shell-sidebar-collapsed: 64px;
  --shell-topbar-height: 52px;
  --shell-content-pad-x: 24px;
  --shell-content-pad-y: 20px;
  --card-pad-dashboard: 20px;
  --card-pad-dense: 16px;
  --grid-gap-dashboard: 20px;
  --grid-gap-dense: 12px;

  /* Border Radius */
  --radius-xs: 4px;        /* Table header bar, tags */
  --radius-sm: 6px;        /* Buttons, inputs, selects, date pickers, chips */
  --radius-md: 8px;        /* Dense POS/Inventory/Accounting panels */
  --radius-lg: 12px;       /* Dashboard & Settings cards, modals */
  --radius-pill: 30px;     /* Status chips, badges, floating setup pill */
  --radius-full: 9999px;

  /* Borders */
  --border-width: 1px;
  --border-card: 1px solid var(--color-border-card);
  --border-control: 1px solid var(--color-border-control);
  --border-table: 1px solid var(--color-border-subtle);

  /* Shadows */
  --shadow-none: none;
  --shadow-card-hover: 0 2px 8px rgba(28, 27, 36, 0.06);
  --shadow-dropdown: 0 6px 20px rgba(28, 27, 36, 0.12);
  --shadow-modal: 0 12px 32px rgba(28, 27, 36, 0.20);

  /* Z-Index Scale */
  --z-sticky-foot: 1;
  --z-sticky-head: 2;
  --z-sticky-corner: 3;
  --z-sidebar: 1000;
  --z-floating-bar: 1010;
  --z-backdrop: 1075;
  --z-modal: 1080;
  --z-topbar: 1200;
  --z-dropdown: 1200;
  --z-toast: 1300;

  /* Motion */
  --duration-fast: 100ms;      /* Button press, focus ring */
  --duration-base: 150ms;      /* Hover, dropdown, tab switch, POS row add */
  --duration-slow: 220ms;      /* Sidebar collapse, modal fade/scale */
  --easing-standard: cubic-bezier(0.2, 0, 0, 1);
  --easing-exit: cubic-bezier(0.4, 0, 1, 1);
}

[data-theme="dark"] {
  --shadow-card-hover: 0 4px 16px rgba(0, 0, 0, 0.45);
  --shadow-dropdown: 0 6px 20px rgba(0, 0, 0, 0.55);
  --shadow-modal: 0 16px 40px rgba(0, 0, 0, 0.65);
}
```

---

## 4. Layout System

### 4.1 App Shell Structure
```
+------------------+---------------------------------------------------------------+
| [BMS]  [<<]      |  Shop Name | [Search Ctrl+K] [+] [Theme] [Alerts(3)] [Avatar] | <- Topbar (52px fixed)
+------------------+---------------------------------------------------------------+
| MAIN             |  Page Title (H1 20px)                      [Secondary] [+ CTA] |
|   Dashboard      |  Tab1 | Tab2 | Tab3                        [Filters / Date]    |
|   New Sale (POS) | ------------------------------------------------------------- |
|                  |                                                               |
| SALES            |                                                               |
|   Sale Bills     |                   Main Content Area                           |
|   Replace        |           (fluid width, 24px horizontal padding,              |
|   Sales Return   |            12-column grid, 16px-20px gutters)                 |
|                  |                                                               |
| PURCHASES        |                                                               |
| ...              |                                                               |
| [250px Sidebar]  |                                                               |
+------------------+---------------------------------------------------------------+
```

- **Sidebar:** Fixed left (`width: 250px`, `z-index: 1000`). Collapses via top-right chevron button to a `64px` icon rail with hover tooltips. Stores collapse state per user.
- **Top Bar:** Fixed top (`height: 52px`, `left: 250px` / `64px`, `z-index: 1200`, `border-bottom: 1px solid var(--color-border-subtle)`). Left: configured Shop Name (`FR-21`, fallback `BMS Store`) + current date. Right:
  1. Global Command Search button (`Ctrl+K`, `width: 220px`, `height: 34px`): searches items, barcodes, bills, parties, customers.
  2. Quick Add (`+`) icon button (`34px × 34px`, `--color-primary`): dropdown for `New Sale (F2)`, `New Purchase`, `Record Borrow Payment`, `New Voucher`.
  3. Theme Toggle icon button (`34px × 34px`): toggles Light (`default`) / Dark mode.
  4. Low-Stock Alert Bell (`34px × 34px`): red count badge when items fall below minimum threshold (`FR-24`), opens dropdown linking to `All Items` filtered to low stock.
  5. User Profile Pill: square colored initials avatar + username + role chip (`Admin` or `Staff`) + dropdown (`Logout` `FR-02`, plus `Shop & Printer Settings` shortcut for Admin).
- **Main Content Area:** `margin-left: 250px` (`64px` collapsed), `padding-top: 52px`, inner padding `20px 24px`, max content width `1600px`.

### 4.2 Grid & Breakpoints
- **Grid:** 12-column CSS Grid (`gap: 20px` on Dashboard; `gap: 12px` on POS/Accounting/Inventory).
- **Breakpoints:**
  - `>= 1280px` (Desktop Counter Primary): Full `250px` sidebar, multi-column split POS layout (8 cols line items + 4 cols payment summary), 4-col KPI strip.
  - `1024px–1279px` (Compact Desktop / Laptop): Default collapsed `64px` sidebar (expandable), 2-col or 4-col KPI strip, 7/5 POS split.
  - `768px–1023px` (Tablet): Overlay drawer sidebar, 2-col KPI cards, stacked POS payment drawer pinned at bottom.
  - `<= 767px` (Mobile): Off-canvas sidebar drawer, 1-col stacked cards, horizontal-scroll tables or mobile summary cards.

### 4.3 Page Header Pattern
1. **Header Row (`min-height: 40px`):** Left: `h1` (`20px`, weight `500`, `--font-heading`) + optional count badge or subtitle (`12px`, `--color-text-secondary`). Right: up to 2–3 actions (`Export`, Secondary action, Primary `+ Create ...` CTA).
2. **Sub-Navigation & Filter Row (when applicable):** Left: underline tabs (`Primary | Analytics`, `Payables | Receivables`, etc.) matching WebWork's `30px`-tall `2px solid var(--color-primary)` underline + `2px × 16px` vertical separator. Right: filter dropdowns, date range picker (`38px`), and Reset Filters link.

### 4.4 Sidebar Accordion Menu Structure (10 Top-Level Sections)

| Sidebar Section | Sub-Items Inside Accordion | Routes | FR Coverage | Role Visibility |
| :--- | :--- | :--- | :--- | :--- |
| **Dashboard** | *(Direct link)* | `/dashboard` | FR-18, FR-24 | All Users (Profit/Valuation KPIs obey FR-29) |
| **Purchase** | `New Purchase`, `Purchase Bills`, `Purchase Return`, `Barcode Labels`, `Borrow (Payables)` | `/purchases/{new,bills,returns,barcode-labels,borrow}` | FR-04–FR-08, FR-15 | All Users (Bill Delete = **Admin Only**) |
| **Sales** | `New Sale`, `Sale Bills`, `Replace / Exchange`, `Sales Return`, `Borrow (Receivables)` | `/sales/{new,bills,exchanges,returns,borrow}` | FR-09–FR-15, FR-30 | All Users (Cost/Discount/Edit obey FR-29) |
| **Parties** | `Parties and Customers` *(Suppliers + Customers tabs)* | `/parties` (`/customers` alias) | FR-17, FR-25, FR-26 | All Users (Party Delete = **Admin Only**) |
| **Department** | `Departments` | `/inventory/departments` (`/departments` alias) | FR-17, FR-25 | All Users (Delete = **Admin Only**) |
| **Inventory** | `All Items`, `Stock Valuation`, `Old Data Stock` | `/inventory/{items,valuation,old-data}` | FR-16, FR-24, FR-25 | All Users (Threshold/Item Edit = **Admin Only**) |
| **Reports** | `Analytics`, `Monthly Report`, `Profit Report` | `/reports/{analytics,monthly,profit}` | FR-19, FR-27 | All Users (`Profit Report` obeys FR-29 statement rule) |
| **Tally** | `Ledgers`, `Vouchers`, `Day Book`, `Ledger Statement`, `Trial Balance`, `Balance Sheet`, `Profit and Loss` | `/accounting/{ledgers,vouchers,day-book,ledger-statement,trial-balance,balance-sheet,profit-loss}` | FR-20, FR-27 | All Users (`Balance Sheet` & `Profit and Loss` obey FR-29) |
| **Settings** | `Shop Info`, `Receipt Printer` | `/settings/{shop,printer}` | FR-21 | **Admin Only** (Hidden & `Access Restricted` for Staff) |
| **Admin** | `Users and Permissions`, `Audit Log`, `Backup and Restore`, `Import Old Data`, `Barcode Counter` | `/admin/{users,audit-log,backup,import,barcode-counter}` | FR-03, FR-22, FR-23, FR-28, FR-29 | **Admin Only** (Hidden & `Access Restricted` for Staff) |

*(Auth routes `/login` and `/setup` render outside the authenticated shell in `AuthLayout`; POS `ReceiptPreviewModal` opens inside `New Sale` and `Sale Bills`.)*

---

## 5. Component Library

### 5.1 Buttons
- **Anatomy:** Optional leading `16px` Phosphor/Heroicons vector icon (`gap: 8px`) + label (`font-weight: 500`, `white-space: nowrap`) + optional trailing spinner when loading.
- **Variants:**
  - `Primary`: bg `var(--color-primary)`, text `var(--color-primary-contrast)`, border `none`.
  - `Secondary / Outline`: bg `var(--color-bg-surface)`, text `var(--color-text-primary)`, border `1px solid var(--color-border-control)`.
  - `Ghost`: bg `transparent`, text `var(--color-text-secondary)`.
  - `Danger`: bg `var(--color-danger)`, text `#FFFFFF` (or `Danger-Outline` for secondary delete triggers).
- **Sizes:** `sm` (`height: 32px`, `padding: 0 12px`, `12px`), `md` (`height: 38px`, `padding: 0 16px`, `14px`), `lg` (`height: 42px`, `padding: 0 20px`, `14px`), all `border-radius: var(--radius-sm)` (`6px`).
- **States:**
  - `hover`: Primary `#6449E5`; Secondary/Ghost bg `var(--color-bg-row-hover)`; Danger `#E5272E`.
  - `focus-visible`: `outline: 2px solid var(--color-focus-ring); outline-offset: 2px`.
  - `active`: `opacity: 0.92` (no layout-shifting scale).
  - `disabled`: Primary bg `var(--color-primary-disabled)`, `cursor: not-allowed`, `opacity: 0.65`.
  - `loading`: `disabled` attribute set, label replaced/accompanied by `16px` spinner (`aria-busy="true"`), width preserved to prevent jitter.

### 5.2 Inputs, Selects, Date Range Picker, Search, Toggles & Tabs
- **Text / Number / Currency Inputs:**
  - **Anatomy:** Visible `<label>` (`12px`–`13px`, weight `500`, `margin-bottom: 4px`, required `*` indicator) + control box (`height: 38px`, `padding: 0 12px`, `border-radius: 6px`, `border: 1px solid var(--color-border-control)`, bg `var(--color-bg-surface)`) + optional `₹` or `%` affix + inline error message below (`12px`, `var(--color-danger-text)`).
  - **States:** `hover` border `var(--color-border-control-hover)`; `focus` border `var(--color-primary)` + `0 0 0 3px var(--color-primary-soft)`; `error` border `var(--color-danger)` + error icon & text; `disabled` bg `var(--color-bg-tile)`, `opacity: 0.7`.
- **Select / Searchable Combobox (Parties, Departments, Items, Customers):**
  - `height: 38px`, trailing chevron `16px`, dropdown menu `max-height: 260px`, `z-index: 1200`, `box-shadow: var(--shadow-dropdown)`, keyboard Up/Down/Enter/Esc navigation. Supports inline "+ Quick Add" footer option for Parties/Departments when permitted.
- **Date Range Picker (`.bms-date-range-picker`):**
  - Trigger button `height: 38px`, `border: 1px solid var(--color-border-control)`, `border-radius: 6px`, leading calendar icon + selected range text (e.g., `01 Dec 2026 – 15 Dec 2026`).
  - Popover includes left preset list (`Today`, `Yesterday`, `This Week`, `Last Week`, `This Month`, `Last Month`, `All Time`, `Custom`) and dual-month calendar grid.
- **Search Input:** `height: 36px–38px`, leading magnifier icon, trailing clear `×` button when non-empty, `300ms` debounce on server/large-list searches (immediate on local barcode/bill filter).
- **Toggles (Switch):** `36px × 20px` pill track (`16px` white knob), off bg `var(--color-border-control)`, on bg `var(--color-primary)`, `150ms` slide transition, always paired with visible label (e.g., `Show Cost Price`, `Auto-Print Receipt`).
- **Tabs:**
  - **Underline Tabs** (page sub-views): `height: 30px`, `padding: 4px 10px 10px`, `14px` weight `500`, separated by `1px × 16px` vertical divider (`var(--color-border-subtle)`), active bottom bar `2px solid var(--color-primary)`, optional numeric pill badge.
  - **Segmented Pill Tabs** (chart/view switchers like `By Qty | By Revenue` or `Bill Lookup | Barcode Scan`): `height: 34px` container (`border: 1px solid var(--color-border-control)`, `radius: 6px`, `padding: 2px`), active segment bg `var(--color-primary-soft)` + text `var(--color-primary)`.

### 5.3 KPI Cards, Data Tables & Status Chips
- **KPI Card:**
  - **Anatomy:** `1px solid var(--color-border-card)`, `border-radius: 12px`, `padding: 16px 20px`, bg `var(--color-bg-surface)`. Top row: Metric label (`13px`, `var(--color-text-secondary)`) + subtle `28px` tinted icon chip. Middle: primary value (`24px`, weight `600`, `tabular-nums`). Bottom: sub-metric or comparison note (`12px`, e.g., `14 Pending · 3 Overdue`).
  - **States:** `loading` shows matching-height skeleton bars (`--color-skeleton-base`); `empty` shows `₹0.00` or `0` cleanly without layout shift.
- **Data Table:**
  - **Anatomy:** Filter bar (`gap: 8px`) above table container (`border: 1px solid var(--color-border-card)`, `border-radius: 8px`, `overflow-x: auto`). Sticky `thead` (`min-height: 42px`, bg `var(--color-bg-table-header)`, `13px` weight `600`, sortable headers show sort chevron and `aria-sort`). Rows: `48px` height (`40px` in POS/dense mode), `padding: 10px 12px`, `border-bottom: 1px solid var(--color-border-subtle)`, hover bg `var(--color-bg-row-hover)`. Footer pagination bar (`Rows per page: 25`, `Showing 1–25 of 184`, Prev/Next buttons).
  - **States:** `loading` (6–8 skeleton rows preserving column widths); `empty` (centered 48px icon + clear explanation + Reset Filters or primary CTA button); `error` (inline alert banner with Retry button).
- **Badges & Status Chips:**
  - `height: 24px`, `padding: 0 10px`, `border-radius: 30px`, `font-size: 12px`, `font-weight: 500`, `1px solid` semantic border + leading `6px` status dot or `12px` icon:
    - `Paid`: `--status-paid-bg` / `--status-paid-text` / `--status-paid-border`
    - `Partial`: `--status-partial-bg` / `--status-partial-text` / `--status-partial-border`
    - `Pending`: `--status-pending-bg` / `--status-pending-text` / `--status-pending-border`
    - `Overdue`: `--status-overdue-bg` / `--status-overdue-text` / `--status-overdue-border`
    - `Cash` / `Online` / `Split` / `Admin` / `Staff` / `Deleted`: neutral or info/primary pills.

### 5.4 Modals, Destructive Dialogs, Toasts, Alerts & Empty States
- **Modals:** `z-index: 1080` over `var(--color-bg-backdrop)` (`z-index: 1075`), `border-radius: 12px`, `border: 1px solid var(--color-border-card)`, `box-shadow: var(--shadow-modal)`. Widths: `sm` `420px`, `md` `560px`, `lg` `800px`, `xl` `1040px`. Sticky header (`20px` title + `×` close button), scrollable body (`padding: 20px`), sticky footer (`padding: 16px 20px`, right-aligned Cancel + Primary/Danger button). `Esc` closes unless `busy`.
- **Destructive Confirmation Dialog (`sm` `440px`):** Red warning icon badge, explicit title (e.g., `Delete Purchase Bill #PB-104?`), bullet summary of exact impact (stock units removed, accounting entries reversed, or blocked reason if units already sold per `FR-07`), plus explicit confirmation input/checkbox for irreversible system actions (`Restore Backup`, `Overwrite Old Data`, `Override Barcode Counter`).
- **Toasts (`z-index: 1300`, top-right, max 3 stacked):** `min-width: 300px`, `max-width: 420px`, `padding: 12px 16px`, `border-radius: 8px`, left `4px` semantic accent bar, icon, message, optional `Undo` / `View` link, auto-dismiss `4000ms` (errors persist until dismissed).
- **Inline Alerts:** Full-width banner (`padding: 10px 14px`, `border-radius: 8px`, `1px` semantic border) used for role-restriction notices, auto-Cash conversion alerts (`FR-04`, `FR-09`), and validation error summaries.
- **Empty States:** Centered container (`padding: 40px 24px`), `40px` muted vector icon (`--color-text-secondary`), `15px` medium title, `13px` explanatory text, and at most one primary CTA button.

### 5.5 Charts (Colors, Legends & Accessibility)
All charts provide hover/keyboard-focus tooltips (`padding: 8px 12px`, `border-radius: 4px`, dark/light adaptive) AND a top-right `View Data Table` toggle (`charts.csv` accessibility fallback):
1. **Sales vs. Purchases Trend (`FR-18`):** Dual-series Line/Area chart. Series 1 (`Sales`): `--chart-1` (`#755AFA`), solid `2.5px` stroke, `12%` area fill. Series 2 (`Purchases`): `--chart-5` (`#0FC7FF`), dashed `2px` (`6px 4px`) stroke for color-independent distinction. Top-right legend.
2. **Monthly Profit Chart (`FR-18`, `FR-19`):** Vertical Column/Bar chart. Positive profit bars `--chart-2` (`#14C7A0`); negative loss months `--chart-8` (`#EF585D`) with signed `₹` labels above/below bars.
3. **Payment Mode Breakdown (`FR-18`):** Donut chart (`innerRadius: 62%`, center total `₹` + bill count), max 4 slices: `Cash` (`#14C7A0`), `Online` (`#128DF0`), `Split` (`#F27A24`), `Partial / Credit` (`#F5B800`). Right-side legend showing Mode, `₹` amount, and `%`.
4. **Top Selling Products (`FR-18`):** Horizontal Bar chart sorted descending (max 8–10 products), `--chart-1` (`#755AFA`) bars with direct quantity and `₹` value labels at bar end.

### 5.6 Domain-Specific POS & Billing Components
- **Barcode Scan Input:**
  - `height: 44px` (`font-family: var(--font-mono)` for barcode value, `15px`), leading barcode scanner icon, placeholder `Scan barcode or type item name / code... [F2]`.
  - **States:** `ready` (subtle `--color-primary` border pulse on `F2` focus); `scan-success` (brief green flash + live status chip `Added: Cotton Shirt (M) - BC00142`); `not-found` / `already-sold` (inline red alert + `aria-live="assertive"` error tone); `multi-match` (opens Old Data Disambiguation Modal showing Size, Purchase MRP, Sale MRP, Remaining Qty per `FR-09`).
- **Bill Line-Item Row (POS & Purchase):**
  - **Sale Row (`40px–44px`):** `#` | `Barcode / Old ID` (mono badge) | `Item & Size` | `Cost` *(hidden unless `Show Cost Price` toggle is ON and user is permitted)* | `MRP (₹)` | `Qty` (locked `1` for unique unit barcode; stepper for Old Data qty) | `Override Price (₹)` (editable post-discount price `>= 0`) | `Line Total (₹)` | `Remove ×`.
  - **Purchase Row:** `Item Name` | `Department` | `Size(s)` (multi-size sub-rows or size chips) | `Qty` | `Buy Rate (₹)` | `Margin % / Sell Price (₹)` (unaffected by supplier discount per Business Rule 6) | `Line Cost (₹)` | `Remove ×`.
- **Payment-Mode Selector (`FR-09`):**
  - 4-option horizontal radio-pill group (`height: 38px`): `Cash` | `Online` | `Split` | `Partial (Credit)`.
  - `Split` reveals two synchronized inputs (`Cash ₹` + `Online ₹` = `Net Payable`; auto-computes remainder).
  - `Partial` reveals `Upfront Paid (₹)` (optional, defaults `0`), `Due Date` (optional), and an info chip: *"Paying full ₹[Total] upfront automatically saves this bill as Cash."* (Business Rule 4).
- **Synchronized Discount Controls (`FR-10`):**
  - Preset chips (`0%`, `5%`, `10%`, `15%`, `20%`) + `Discount %` numeric input + `Discount ₹` numeric input + `Target Final Amount ₹` input. Changing any one updates the others immediately; clamped so line prices never fall below `₹0.00` and total never becomes negative (Business Rule 7).

---

## 6. Screen Specifications

### 6.1 First-Time Admin Setup (`FR-01`) & Login (`FR-02`)
- **Purpose:** Enforce initial Admin creation when zero accounts exist; authenticate active users otherwise.
- **FR IDs:** `FR-01`, `FR-02`
- **Layout (Centered Card `420px` wide on `--color-bg-canvas`):**
```
+--------------------------------------------+
|              [BMS Logo]  BMS               |
|    Business Management & Point of Sale     |
+--------------------------------------------+
|  Create Admin Account  (if 0 users)        |
|  OR Sign In to BMS     (if >=1 user)       |
|                                            |
|  Username *                                |
|  [______________________________________]  |
|                                            |
|  Password *  (min 6 chars)        [Eye]    |
|  [______________________________________]  |
|                                            |
|  Confirm Password * (Setup only)  [Eye]    |
|  [______________________________________]  |
|                                            |
|  [x] Inline Error Banner (if invalid)      |
|                                            |
|  [         Create Admin & Sign In        ] |
+--------------------------------------------+
```
- **States:** `loading` (submit button spinner, inputs disabled), `error` (clear inline alert: *"Invalid username or password"* or *"Account is deactivated. Contact your Admin."*), `locked` (once 1 user exists, Setup route redirects immediately to Login).
- **Key Interactions:** Password visibility toggle; supports browser password managers and paste; `Enter` submits form.

### 6.2 Business Dashboard (`FR-18`, `FR-24`)
- **Purpose:** Give the Shop Owner and permitted Staff a live period-scoped overview of sales, purchases, profit, credit exposure, stock health, and quick actions.
- **FR IDs:** `FR-18`, `FR-24`
- **Layout:**
```
+-----------------------------------------------------------------------------+
| Good morning, [Name]                [Period: Today v] [Custom Range] [+Sale]|
| Quick Actions: [+ New Sale] [+ New Purchase] [Record Borrow] [All Items]    |
+-----------------------------------------------------------------------------+
| [Sales ₹]       [Purchases ₹]     [Profit ₹ *]      [Stock Qty / Value ₹]   |
| [Cash Sales ₹]  [Credit Sales ₹]  [Credit Purch ₹]  [Receivables / Payables]|
+-----------------------------------------------------------------------------+
| [Sales vs Purchases Trend (Line/Area) - 7 cols] | [Payment Mode Mix - 5 cols]|
+-----------------------------------------------------------------------------+
| [Monthly Profit (Bar) - 6 cols]                 | [Top Selling Products - 6] |
+-----------------------------------------------------------------------------+
| [Low Stock Alerts (Threshold) - 6 cols]         | [Recent Activity & Today]  |
+-----------------------------------------------------------------------------+
* Profit KPI & Monthly Profit hidden for Staff unless granted via FR-29.
```
- **Elements:** Period selector (`Today`, `This Week`, `This Month`, `Last Month`, `All Time`, `Custom`), 4 quick-action buttons, 8 KPI cards (`4 × 2` desktop grid), 4 interactive charts with `View Table` toggle, Low Stock Alerts widget (items below configured threshold `FR-24` with quick link to item), Stock Summary, Recent Purchases/Sales tabs, Today's Business Summary card.
- **States:** `loading` (KPI + chart skeletons), `empty` (for zero transactions in period: friendly empty card with `+ Record First Sale` CTA; if zero low-stock items: green checkmark *"All items are above minimum thresholds"*), `error` (per-widget Retry).

### 6.3 New Sale — POS Billing Screen (`FR-09`, `FR-10`, `FR-11`)
- **Purpose:** High-speed counter billing across barcode-tracked new stock and legacy Old Data stock.
- **FR IDs:** `FR-09`, `FR-10`, `FR-11`
- **Layout (8-col Left Workspace / 4-col Sticky Checkout Panel):**
```
+-----------------------------------------------+-----------------------------+
| New Sale   Bill #SB-1042  Date [15 Dec 2026]  | CUSTOMER & PAYMENT          |
| [Scan barcode or search item name...    [F2]] | Customer Name [___________] |
| [Toggle: Show Cost Price (off)]               | Phone         [___________] |
+-----------------------------------------------+-----------------------------+
| # | Code/BC | Item & Size | MRP | Qty | Price | Subtotal     | [x] |
| 1 | BC00142 | Linen Shirt M | 999 | 1  |  999  | 999.00 | [x] | Subtotal:   ₹2,498.00 |
| 2 | OLD-088 | Denim Jeans 32| 1499| 1  | 1499  |1499.00 | [x] | DISCOUNT [F8]         |
|   |         |             |     |    |       |        |     | [0%][5%][10%][15%]    |
|   |         |             |     |    |       |        |     | % [___] ₹ [___]       |
|   |         |             |     |    |       |        |     | Target Total ₹ [____] |
|   |         |             |     |    |       |        |     | --------------------- |
|   |         |             |     |    |       |        |     | NET PAYABLE ₹2,248.20 |
|   |         |             |     |    |       |        |     | PAYMENT MODE [F4]     |
|   |         |             |     |    |       |        |     | (Cash|Online|Split|   |
|   |         |             |     |    |       |        |     |  Partial)             |
|   |         |             |     |    |       |        |     | [ Save & Print (F9) ] |
+-----------------------------------------------+-----------------------------+
```
- **Key Interactions:** Auto-focuses barcode box on load and after each item add; Old Data multi-match opens Disambiguation Modal; `Cost` column toggles via switch (when permitted by `FR-29`); editing bill discount recalculates `Net Payable` live; saving opens Receipt Preview modal (or triggers silent auto-print when enabled in `FR-21`) and clears cart for next customer.
- **States:** `empty` cart (centered barcode illustration *"Scan a barcode or press F2 to begin billing"*); `error` (duplicate barcode already in cart, sold/unavailable barcode error, or negative-discount safety block).

### 6.4 Sale Bills, Replace (Exchange) & Sales Return (`FR-11`, `FR-12`, `FR-13`, `FR-14`, `FR-30`)
- **Sale Bills (`/sales/bills` — `FR-11`, `FR-12`, `FR-30`):**
  - Filter bar: Search (Bill #, Customer), Payment Mode (`All | Cash | Credited`), Date Range Picker, Export.
  - Table columns: `Bill #` | `Date` | `Customer` | `Items` | `Payment Mode` | `Status` | `Total (₹)` | `Actions (View/Print Receipt, Share Digital Bill FR-30, Edit FR-12)`.
  - **Edit Sale Bill Modal/View (`FR-12`):** Editable bill date, bill number, customer name/phone, bill discount, and line prices with live preview of recalculated accounting totals; hidden/disabled if Staff lacks edit permission under `FR-29`.
- **Replace / Exchange (`/sales/replace` — `FR-13`):**
  - Dual-pane transaction card: Left *"Returned Sold Item(s)"* (scan/enter sold barcode) vs. Right *"New Replacement Item(s)"* (scan/search available stock + optional discount on new items) + Bottom *"Net Difference Bar"* (shows `Customer Pays ₹X` or `Refund / Credit ₹Y`, optional note, `[Save Exchange]`) + tab for `Replace Bills` history list.
- **Sales Return (`/sales/returns` — `FR-14`):**
  - Segmented mode toggle: `Lookup Original Bill` (search by Bill # or Customer, select items & return qty up to `sold - previously returned`) OR `Scan Sold Barcode`.
  - Mandatory `Return Reason` input + `Refund Summary` + `[Process Sales Return]`. Second tab: `Sales Return Bills` filtered by date range.

### 6.5 New Purchase, Purchase Bills, Purchase Returns & Barcode Sheet (`FR-04`–`FR-08`)
- **New Purchase (`/purchases/new` — `FR-04`, `FR-05`):**
  - Header bar: Mode toggle (`Cash` | `Credit`), Party (Supplier) searchable select + `+ Quick Add Party`, Date, optional Invoice #, Contact, Address, GST #.
  - Credit fields (when `Credit` selected): `Upfront Paid (₹)` + `Due Date` + auto-Cash conversion notice when `Upfront Paid == Net Payable`.
  - Multi-item & multi-size entry grid: Item Name, Department, Size rows (`S: qty`, `M: qty`, `L: qty`), Buy Rate (`₹`), Margin % / Intended Sell Price (`₹`).
  - Footer tax & discount summary: `CGST %`, `SGST %`, `IGST %`, `Supplier Discount %` (with explicit note: *"Reduces purchase cost only; retail sell price remains ₹[X]"*), `Total Units`, `Net Payable (₹)`, `[Save & Generate Barcodes]`.
  - Post-Save state transitions directly into **Barcode View & Print Sheet Modal (`FR-05`)**.
- **Purchase Bills (`/purchases/bills` — `FR-05`, `FR-06`, `FR-07`):**
  - Tabs: `Active Purchase Bills` | `Deleted Bills` (`FR-07`).
  - Filter bar: `All | Cash | Credited`, Date Range Picker, Party search.
  - Row actions: `Inspect Line Items` (drawer/modal), `View/Print Barcodes` (`FR-05`), and `Delete Bill` (**Admin Only** — `FR-07`; disabled with tooltip/blocked explanation if `>=1` unit sold, opens Destructive Confirmation dialog if `0` units sold).
- **Purchase Return (`/purchases/returns` — `FR-08`):**
  - Tabs: `Record Return` | `Purchase Return Bills`.
  - Barcode input accepting unsold available unit barcodes + Supplier preview + `Return Reason` + stock & supplier balance impact summary + `[Save Purchase Return]`.
- **Barcode View & Label Sheet (`FR-05`):**
  - Modal or sub-view showing generated unit barcodes (`Item`, `Size`, `Price`, `Barcode`) + Sheet Configurator (`Grid Columns × Rows`, toggles for `Shop Name`, `Item Name`, `Size`, `Price`) + live A4 Grid Preview + `[Print Barcode Sheet]`.

### 6.6 Credit ("Borrow") Payables & Receivables (`FR-15`, `FR-30`)
- **Purpose:** Manage unpaid/partial/overdue supplier payables and customer receivables and record payments.
- **FR IDs:** `FR-15`, `FR-30`
- **Layout:**
  - Underline Tabs: `Customer Receivables (Sales)` | `Supplier Payables (Purchases)`.
  - 4 KPI Cards: `Total Borrow (₹)` | `Pending Bills` | `Paid Today (₹)` | `Overdue Bills` (danger accent when > 0).
  - Filter Bar: Search (Party/Customer/Bill #), Date Preset/Range, Status (`All | Pending | Partial | Paid | Overdue`), Sort (`Date | Amount`), Export (`FR-27`).
  - Table Columns: `Bill #` | `Party / Customer` | `Bill Date` | `Due Date` | `Bill Total (₹)` | `Paid (₹)` | `Remaining (₹)` | `Status` (`Pending` / `Partial` / `Paid` / `Overdue` auto-flagged) | `Actions`.
  - Row Actions: `[Record Payment]` (opens modal with Amount `<= Remaining`, Payment Date, Mode `Cash / UPI / Bank / Card / Other`, Reference #, Notes), `[Payment History]` (timeline drawer), `[Share Reminder]` (`FR-30` on Receivables).

### 6.7 Inventory, Parties, Departments & Customers (`FR-16`, `FR-17`, `FR-24`, `FR-25`, `FR-26`)
- **Inventory (`/inventory/*` — `FR-16`, `FR-24`, `FR-25`):**
  - Underline Tabs: `All Items` | `Stock Valuation` | `Old Data Stock`.
  - **All Items:** Search, Department filter, `Low Stock Only` toggle. Columns: `Item Name` | `Size` | `Department` | `Purchased` | `Sold` | `Remaining` | `Min Alert Threshold` (Admin editable inline/modal `FR-24`, `0` = off) | `Projected Margin` | `Edit` (Admin `FR-25`).
  - **Stock Valuation:** Top summary cards (`Total Items`, `Total Stock Qty`, `Total Stock Value ₹`) + table (`Item`, `Stock Qty`, `Avg Buy Rate ₹`, `Stock Value ₹`).
  - **Old Data Stock:** Search + paginated table (`Unique ID`, `Item Code`, `Barcode`, `Size`, `Purchase MRP ₹`, `Sale MRP ₹`, `Remaining Qty`, `Sold Qty`, `Return Count`, `Stock Value ₹`).
- **Parties (`/parties` — `FR-17`, `FR-25`):** Search + `[+ Add Party]` modal (unique Name, Contact, Address, GST #). Table with `[Edit]` (`FR-25`, preserves historical bills) and `[Delete]` (**Admin Only**; warns/blocks if referenced by bills).
- **Departments (`/departments` — `FR-17`, `FR-25`):** Unique category list with `[+ Add Department]`, `[Rename]` (`FR-25`), and `[Delete]` (**Admin Only** with reference guard).
- **Customers (`/customers` — `FR-26`):** Search by name/phone, edit Name/Phone, click row to open Customer History Drawer showing 3 tabs: `Sale Bills`, `Returns & Exchanges`, and `Credit Balance (₹)`.

### 6.8 Analytics, Monthly Report & Profit Report (`FR-19`, `FR-27`)
- **Analytics (`/reports/analytics` — `FR-19`, `FR-27`):**
  - Top Purchase & Sale summary strip + global filter bar (Period/Date Range, Party/Customer, Bill #, Product, Payment Mode, Sort Order) + `[Export Printable / Spreadsheet]` (`FR-27`).
  - Underline Tabs: `Purchase Bills` | `Sale Bills` | `Replace Bills` | `Sold Items` | `Deleted Bills` (*Admin only `[ASSUMPTION]`*).
- **Monthly Report (`/reports/monthly` — `FR-19`, `FR-27`):**
  - Year selector + Export (`FR-27`). 12-month table + bar comparison showing `Month` | `Purchases (₹)` | `Sales (₹)` | `Profit (₹)` *(obeys FR-29)* | `Items Sold` + Annual Total footer.
- **Profit Report (`/reports/profit` — `FR-19`, `FR-27`):**
  - Date Range Picker + Export (`FR-27`). 4 KPI cards (`Total Purchases`, `Total Sales`, `Total Profit`, `Profit Margin %`) + line-by-line profit table (`Date`, `Bill #`, `Item`, `Qty`, `Cost ₹`, `Sale ₹`, `Profit ₹`, `Margin %`).

### 6.9 Accounting Module (`FR-20`, `FR-27`)
- **Purpose:** Double-entry ledger, manual/auto voucher management, and standard financial statements.
- **FR IDs:** `FR-20`, `FR-27`
- **Sub-Screens:**
  - **Ledgers & Ledger Statement:** Left/Top filter by Account Group + `[+ New Ledger]` (Group, Name, Opening Balance `Dr`/`Cr`, Contact/Tax details) + `[Edit]` / `[Delete]` (Admin). Clicking any ledger opens **Ledger Statement** (date-filtered Debit/Credit running balance + Export `FR-27`).
  - **Vouchers & Day Book:** `[+ New Voucher]` (`Payment`, `Receipt`, `Contra`, `Journal` — balanced Debit/Credit entry validator showing `Difference: ₹0.00` before Save) + filterable **Voucher List** (includes auto-generated Purchase/Sales vouchers tagged `Auto`) + **Day Book** chronological view.
  - **Trial Balance, Balance Sheet & Profit & Loss:** Date / Period selector + `[Export Printable / Spreadsheet]` (`FR-27`) + classic two-column or hierarchical indented accounting tables with `tabular-nums` alignment and balanced totals verification footer.

### 6.10 Settings, Backup, Legacy Import & Barcode Counter (Admin Only — `FR-21`, `FR-22`, `FR-23`)
Uses WebWork's split-pane Settings layout (left vertical Settings sub-nav `220px` + right form card) for Admin only:
- **Shop Info & Printer (`/settings/shop-printer` — `FR-21`):**
  - Shop Info card: Shop Name, Phone, Address, GST Number, Receipt Footer Note, `[Save Shop Info]`.
  - Receipt Printer card: Connection Method, Paper Width radio (`58 mm` | `80 mm` default), `Auto-Cut` toggle, `Auto-Print on Sale Save` toggle, `[Save Printer Settings]`, and `[Run Test Print]` button.
- **Backup & Restore (`/settings/backup` — `FR-22`):**
  - `[Create Timestamped Backup]` button + Saved Backups table (`Timestamp`, `Size`, `[Download Full Backup]`, `[Restore]`).
  - Upload Backup dropzone + `[Restore from File]` -> triggers high-friction Confirmation Modal noting an automatic safety backup will be created before overwrite.
- **Legacy Old Data Import (`/settings/import-old-data` — `FR-22`):**
  - Current Old Data Row Count KPI badge + Spreadsheet Upload dropzone + validation status preview + `[Validate & Overwrite Old Data]` (rolls back automatically if validation fails, showing row-level error report).
- **Barcode Counter (`/settings/barcode-counter` — `FR-22`):**
  - Displays current `Last Barcode` counter (`mono` readout) + numeric update input. Entering a value below the highest used barcode triggers an explicit Warning Modal explaining overlap risk and requiring confirmation.

### 6.11 Admin Governance: Users, Permissions & Audit Log (Admin Only — `FR-03`, `FR-23`, `FR-28`, `FR-29`)
- **User Management (`/admin/users` — `FR-03`):**
  - `[+ Add Staff / Admin]` modal (unique username, role, password `>=6` chars).
  - Table: `Username` | `Role` | `Status (Active/Inactive)` | `Actions (Edit, Reset Password, Toggle Active, Delete)`. Lockout rules (`FR-03`) disable `Deactivate`/`Delete` on the currently signed-in user or last active user with explanatory tooltip.
- **Staff Permissions (`/admin/permissions` — `FR-29`):**
  - Staff user selector on left -> permission matrix card on right with toggles & limits: `View Purchase Cost Prices`, `Max Discount Limit (%)`, `Edit Existing Sale Bills`, `Record Borrow Payments`, `Create/Edit Accounting Vouchers`, `View Profit Report`, `View Balance Sheet & P&L`, `Export Reports`.
- **Audit Log (`/admin/audit-log` — `FR-28`):**
  - Read-only filterable table (User, Action Type, Date Range, Search) showing `Timestamp` | `Acting User` | `Action Category` (bill create/edit/delete, payment, role change, backup restore, legacy import) | `Target ID` | `Change Summary`.

---

## 7. Print and Export Design

### 7.1 Thermal Receipt (`80 mm` Default / `58 mm` Compact — `FR-11`, `FR-21`)
- **Paper Widths:** `80 mm` paper (`72 mm` printable width, ~42–48 monospace chars/line); `58 mm` paper (`48 mm` printable width, ~32 monospace chars/line).
- **Styling:** Monochrome `#000000` on `#FFFFFF`, `var(--font-mono)`, `11px` (`80 mm`) / `10px` (`58 mm`), `line-height: 1.35`, zero background fills, `1px dashed #000000` section dividers.
```
================================================
               [SHOP NAME (14px BOLD)]
        [Address Line 1, City - PIN]
      Ph: [Phone]  |  GSTIN: [GST Number]
------------------------------------------------
Bill No: SB-1042          Date: 15 Dec 2026 14:22
Cashier: Staff01          Cust: Rajesh (98765...)
------------------------------------------------
Item                   Qty   Rate       Amount
------------------------------------------------
Linen Shirt (M)          1  999.00      999.00
Denim Jeans (32)         1 1499.00     1499.00
------------------------------------------------
Subtotal:                             2,498.00
Discount (10%):                        -249.80
NET PAYABLE:                       Rs.2,248.20
------------------------------------------------
Payment Mode: Split (Cash: 1,000 | Online: 1,248.20)
Status: PAID
------------------------------------------------
         [Configured Receipt Footer Note]
            Thank you for shopping!
================================================
                  [Auto-Cut]
```

### 7.2 Barcode Label Sheet (`A4` `210 mm × 297 mm` — `FR-05`)
- **Configurable Grid:** User selects columns (`2`–`5`) and rows (`6`–`14`) per A4 sheet, page margins (`5 mm–10 mm`), and gap (`2 mm–4 mm`).
- **Label Cell Anatomy (`1px dotted #CBD5E1` trim guide, optional):**
  1. Shop Name *(optional, `8px` uppercase bold)*
  2. Item Name & Size *(optional, `9px` weight `600`, truncated cleanly at 2 lines)*
  3. High-contrast 1D Barcode bars (`#000000` on `#FFFFFF`, `min-height: 10 mm`, quiet zone `>= 2 mm` left/right)
  4. Human-readable Barcode ID (`8px` mono) + Price `₹1,299.00` *(optional, `10px` bold right-aligned)*

### 7.3 Printable Reports, Accounting Statements & Digital Bills (`FR-27`, `FR-30`)
- **A4 Print Layout (`@media print`):** Hides sidebar, top bar, filter chips, and action buttons. Renders monochrome Shop Info header, Report Title, Applied Filters line (e.g., `Period: 01 Dec 2026 – 15 Dec 2026 | Mode: All`), full-width `1px`-bordered table with repeating `thead`, `tabular-nums` right-aligned money columns, and `Page X of Y` + Generated Timestamp footer.
- **Spreadsheet Export (`FR-27`):** Row 1–3 metadata header (Shop Name, Report Name, Active Filters), Row 4 frozen column headers, raw numeric values formatted as `₹#,##,##0.00` without merged data cells.
- **Shareable Digital Bill / Credit Reminder (`FR-30`):** Clean A4/compact single-page downloadable invoice/statement showing Shop Info, Customer Name/Phone, itemized bill or outstanding Borrow balance summary (Due Date, Total, Paid, Remaining), and payment status pill.

---

## 8. Role-Based UI Rules

| Feature / Capability | Shop Owner (`Admin`) | Staff (`User`) |
| :--- | :--- | :--- |
| Initial Setup (`FR-01`), User Mgmt (`FR-03`), Permissions (`FR-29`), Audit Log (`FR-28`) | Full Access | **Hidden** from nav & UI; direct URL shows 403 card |
| Shop/Printer (`FR-21`), Backup/Import/Barcode Counter (`FR-22`) | Full Access | **Hidden** from nav & UI; direct URL shows 403 card |
| Delete Any Record (Purchase Bills `FR-07`, Parties/Depts `FR-17`, Ledgers `FR-20`, Users `FR-03`) | Shown (subject to eligibility rules) | **Hidden** across all tables and detail views (`FR-23`) |
| Edit Existing Sale Bills (`FR-12`) | Allowed | **Allowed** by default; obeys Admin toggle in `FR-29` |
| Record Borrow Payments (`FR-15`) & Create/Edit Vouchers (`FR-20`) | Allowed | **Allowed** by default; obeys Admin toggle in `FR-29` |
| View Purchase Cost Prices on POS (`FR-09`) & Apply High Discounts (`FR-10`) | Full Access | Obeys `FR-29` (`Show Cost Price` hidden if disallowed; discount capped at configured `%`) |
| Profit Report (`FR-19`), Balance Sheet & Profit & Loss (`FR-20`) | Full Access | **`[ASSUMPTION]` Hidden** by default (`FR-23`); shown only if granted in `FR-29` |

**Authorization Error State (`403`):** If a Staff account navigates directly to a restricted URL or triggers a blocked action, the system blocks execution and renders a centered empty-style state (`Lock` icon, *"Access Restricted: Only the Shop Owner (Admin) can access this area."*, `[Return to Dashboard]` button) or an `assertive` error toast.

---

## 9. UX Patterns

- **Form Validation:** Validate on blur and submit. Never wipe user input on failure. Multi-error forms display a top `error` alert summary linking to invalid fields, alongside inline `12px` red field messages (`aria-describedby`).
- **Error Messages:** Use plain retail language stating what failed and how to fix it (e.g., *"Cannot delete Purchase Bill #PB-88 because 3 of 12 units have already been sold."* instead of generic errors).
- **Destructive & Risky Confirmation:** Single-item delete uses a compact `440px` modal naming the item; system-wide overwrites (`Restore Backup`, `Import Old Data`, `Lower Barcode Counter`) require checking `"I understand existing records will be overwritten"` before enabling the Confirm button.
- **POS Keyboard Shortcuts (`/sales/new`):**
  - `F2` (or `Alt+B`): Focus Barcode / Search input
  - `F4`: Cycle / focus Payment Mode (`Cash`, `Online`, `Split`, `Partial`)
  - `F8`: Focus Bill Discount `%` input
  - `F9` or `Ctrl+Enter`: Save Sale & Print Receipt
  - `Shift+F2`: Focus Customer Name/Phone
  - `Ctrl+K`: Open Global Workspace Search (anywhere in app)
  - `Esc`: Close active modal/popover and return focus to Barcode input on POS
- **Loading & Empty States:** Use layout-matching skeleton placeholders during initial fetch (`<= 300ms` fade-in); keep action buttons disabled with inline spinners during save to block double-billing. Empty states always explain *why* nothing is shown (e.g., active filter vs zero data) and offer a 1-click recovery action.
- **Number, Date & Currency Formatting:**
  - Currency: `₹` prefix + `en-IN` grouping + 2 decimals (`₹1,23,456.00`; negative `-₹1,250.00`).
  - Dates: `DD MMM YYYY` (`15 Dec 2026`) in UI/receipts; `DD MMM YYYY, HH:mm` (`15 Dec 2026, 14:22`) in Audit Log and Backups.

---

## 10. Responsive Behavior

| Breakpoint | Sidebar | Dashboard & Reports | POS (`New Sale`) | Tables |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop (`>=1280px`, Primary)** | `250px` fixed (collapsible to `64px`) | 4-col KPI strip + 2-col 12-grid charts | 8-col scan/cart left + 4-col sticky checkout right | Full multi-column sticky-header table |
| **Compact Desktop (`1024px–1279px`)** | `64px` collapsed rail default | 4-col KPI strip + 2-col charts | 7-col cart + 5-col checkout panel | Full table with compact `10px` cell padding |
| **Tablet (`768px–1023px`)** | Overlay drawer (`Menu` button in topbar) | 2-col KPI cards + stacked 1-col charts | Full-width cart + pinned bottom checkout summary bar | Horizontal scroll wrapper + sticky first column |
| **Mobile (`375px–767px`)** | Full-height off-canvas drawer | 1-col KPI stack + simplified summary tables | Sticky barcode bar top + stacked item cards + bottom checkout sheet | Stacked card view per record (Bill #, Status, Total, Action) |

---

## 11. Accessibility

- **Contrast Ratios:** All primary text (`#1C1B24` light / `#E7E9F2` dark) exceeds `14:1`; secondary text (`#606078` light / `#A6A4BE` dark) exceeds `6:1`; minimum `4.5:1` for normal text and `3:1` for large headings, icons, and input borders in both Light and Dark themes.
- **Focus Visibility:** Every interactive control (including modal buttons, table row actions, and close icons) exposes `:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: 2px; }`. Never remove outlines without replacement.
- **Keyboard Navigation:** Logical DOM tab order matching visual flow; modals trap focus inside until dismissed and return focus to the triggering element; charts include a keyboard-accessible `View Data Table` toggle.
- **Touch Target Sizes:** Minimum `36px–44px` interactive height on desktop (`38px` inputs/buttons, `44px` POS barcode input); minimum `44px × 44px` tap area (or expanded padding hit-box) with `8px` spacing between targets on tablet/mobile.
- **Screen-Reader Semantics:** Every form input has an explicit `<label for="...">`; icon-only buttons have `aria-label`; decorative icons use `aria-hidden="true"`; POS barcode scan feedback uses `aria-live="polite"` for added items and `role="alert"` (`aria-live="assertive"`) for scan/validation errors.
- **Reduced Motion:** Honor `@media (prefers-reduced-motion: reduce)` by setting transition durations to `0.01ms`.

---

## 12. Requirement Coverage Table

| FR ID | Requirement Summary | Fulfilling Screen(s) / View(s) | Role Access |
| :--- | :--- | :--- | :--- |
| **FR-01** | First-time Admin setup when 0 users exist | First-Time Admin Setup (`/setup`) | Unauthenticated (0 users only) |
| **FR-02** | Login & Logout with active-user check | Login (`/login`) + Topbar User Menu | All Active Users |
| **FR-03** | Admin user CRUD & lockout protection | User Management (`/admin/users`) | Admin Only |
| **FR-04** | Cash/Credit purchase bill with tax & supplier discount | New Purchase (`/purchases/new`) | All Users |
| **FR-05** | Unique sequential barcodes & printable label sheets | New Purchase (`/purchases/new`), Purchase Bills (`/purchases/bills`), Barcode Label Sheet Modal | All Users |
| **FR-06** | Date-wise Purchase Bills & line-item inspection | Purchase Bills (`/purchases/bills`) | All Users |
| **FR-07** | Admin delete eligible purchase bill (0 sold) | Purchase Bills (`/purchases/bills` — Active & Deleted Bills tabs) | Admin Only (Delete) |
| **FR-08** | Barcode-based Purchase Returns & list | Purchase Return (`/purchases/returns`) | All Users |
| **FR-09** | POS Sale bill (barcodes, search, Old Data, modes) | New Sale POS (`/sales/new`) + Old Data Disambiguation Modal | All Users (Cost toggle obeys FR-29) |
| **FR-10** | Synchronized discounts & per-item price override | New Sale POS (`/sales/new`), Edit Sale Bill (`/sales/bills`) | All Users (Limit obeys FR-29) |
| **FR-11** | Sale Receipt view & auto/manual thermal print | New Sale POS (`/sales/new`), Sale Bills (`/sales/bills`), Receipt Preview Modal | All Users |
| **FR-12** | View, filter & edit existing Sale Bills | Sale Bills (`/sales/bills`) | All Users (Edit obeys FR-29) |
| **FR-13** | Single-transaction Customer Exchange (Replace) | Replace / Exchange (`/sales/replace`) | All Users |
| **FR-14** | Sales Returns (bill lookup or barcode) & list | Sales Return (`/sales/returns`) | All Users |
| **FR-15** | Credit Borrow Payables/Receivables & payments | Credit Borrow (`/borrow`) + Payment Modal & History Drawer | All Users (Obeys FR-29) |
| **FR-16** | All Items, Stock Valuation & Old Data Stock | Inventory (`/inventory/items`, `/valuation`, `/old-data`) | All Users (Buy rate obeys FR-29) |
| **FR-17** | Parties & Departments add, view, Admin delete | Parties (`/parties`), Departments (`/departments`) | All Users (Delete = Admin Only) |
| **FR-18** | Business Dashboard (periods, KPIs, charts, alerts) | Dashboard (`/dashboard`) | All Users (Profit obeys FR-29) |
| **FR-19** | Analytics, Monthly Report & Profit Report | Analytics (`/reports/analytics`), Monthly Report (`/reports/monthly`), Profit Report (`/reports/profit`) | Analytics/Monthly: All Users (obeys FR-29); Profit: Admin default |
| **FR-20** | Accounting Ledgers, Vouchers & Financial Statements | Accounting (`/accounting/ledgers`, `/vouchers`, `/trial-balance`, `/balance-sheet`, `/profit-loss`) | Ledgers/Vouchers/TB: All Users (Delete = Admin); BS/P&L: Admin default |
| **FR-21** | Shop Info, Printer settings & test print | Settings — Shop & Printer (`/settings/shop-printer`) | Admin Only |
| **FR-22** | Backup/Restore, Old Data import, Barcode counter | Settings — Backup (`/settings/backup`), Legacy Import (`/settings/import-old-data`), Barcode Counter (`/settings/barcode-counter`) | Admin Only |
| **FR-23** | Strict Staff (`User`) role enforcement | App Shell Sidebar, Route Guards, All Screens | Enforced System-Wide |
| **FR-24** | Per-item minimum stock alert thresholds | Inventory — All Items (`/inventory/items`), Dashboard Low Stock Alerts, Topbar Alert Bell | Config = Admin Only; View = All |
| **FR-25** | Edit Parties, Departments & item catalog safely | Parties (`/parties`), Departments (`/departments`), All Items (`/inventory/items`) | Parties/Depts Edit = All; Item Edit & Deletes = Admin Only |
| **FR-26** | Dedicated Customer directory & history | Customers (`/customers`) + Customer History Drawer | All Users |
| **FR-27** | Export Reports & Accounting Statements | Analytics, Monthly, Profit, Borrow, Ledgers, Trial Balance, Balance Sheet, P&L | Obeys report role access & FR-29 |
| **FR-28** | Audit log of sensitive/destructive actions | Audit Log (`/admin/audit-log`) | Admin Only |
| **FR-29** | Granular per-module Staff permissions | Staff Permissions (`/admin/permissions`) | Config = Admin Only |
| **FR-30** | Shareable digital customer bills & credit reminders | Sale Bills (`/sales/bills`), Credit Borrow (`/borrow`) — Digital Bill/Reminder Modal | All Users |

*Gap Check:* All 30 requirements (`FR-01` through `FR-30`) map to one or more explicit screens; zero unmapped requirements.

---

## 13. Open Questions

1. **Custom Brand Mark (`BMS`):** `[ASSUMPTION]` A clean geometric monogram (`BMS`) paired with `#755AFA` is specified above; confirm if you will supply a custom SVG logo file later.
2. **UI/UX Pro Max vs. WebWork Hybrid Defaults (`[ASSUMPTION]`):** Confirm whether the 4 hybrid choices in Section 2.3 (`#755AFA` primary + strict semantic profit/danger colors, `Poppins` headings + `Inter` tabular-nums body/tables, dark sidebar `#0D0A1E` in Light Mode, and dual-density spacing) match your preference, or if you want pure Trust Blue (`#2563EB`) / light sidebar instead.
3. **Default Granular Permission Preset (`FR-29`):** `[ASSUMPTION]` Newly created Staff accounts default to: *Cost Price Visible = Off, Max Discount = 10%, Edit Sale Bills = On, Borrow Payments = On, Vouchers = On, Profit Report / Balance Sheet / P&L = Off*. Confirm if different defaults are preferred.
4. **Digital Sharing Channels (`FR-30`):** `[ASSUMPTION]` Specified as a downloadable formatted digital invoice/statement document with a one-click Copy Share Summary action, without assuming external third-party messaging APIs.
