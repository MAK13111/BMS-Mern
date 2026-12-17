# AGENTS.md — BMS (Business Management and Point-of-Sale System)

This file is read by the AI agent on every task. Follow it strictly. If anything here conflicts with a request, or a requirement is unclear, **stop and ask before coding**.

## 1. Project Overview
BMS is a Business Management and POS web app for a single retail shop. Roles: **Admin** (shop owner) and **User** (staff).

Source-of-truth documents (read before building any feature):
- `Docs/requirements.md` — functional requirements FR-01 to FR-30 and business rules
- `Docs/SOW.txt` — scope, deliverables, acceptance criteria
- `DESIGN.md` — UI/UX design system and screen specs

Never add features that are not in the requirements. Every feature, route, and screen must trace to an FR ID.

## 2. Tech Stack
- Backend: Node.js, Express, MongoDB, Mongoose
- Frontend: React (Vite) [ASSUMPTION: Vite, not Next.js]
- Language: JavaScript, ES modules [ASSUMPTION: confirm JS vs TypeScript]
- Auth: JWT or session, server-enforced roles [ASSUMPTION]

## 3. Skills to Use
| Task | Skill |
|---|---|
| Backend structure and patterns | `nodejs-backend-patterns`, plus custom `mern-feature-backend` rules in section 5 |
| React code and performance | `vercel-react-best-practices` (ignore Next.js-only rules) |
| MongoDB schema design | `mongodb-schema-design` |
| UI/UX and styling | UI/UX Pro Max, following `DESIGN.md` |

Where a skill conflicts with this file, **this file wins**.

## 4. Repository Structure
```
/
  AGENTS.md
  DESIGN.md
  Docs/
    requirements.md
    SOW.txt
  backend/
    src/
      app.js                 # builds express app, mounts features
      server.js              # starts server, process-level handlers
      config/                # env and db connection only
      core/                  # featureLoader, eventBus, errorHandler, asyncHandler, logger
      shared/                # generic utils and middleware only (no business logic, no models)
      features/
        <feature>/
          index.js           # ONLY file other features may import (public interface)
          <feature>.routes.js
          <feature>.controller.js
          <feature>.service.js
          <feature>.model.js
          <feature>.validation.js
          <feature>.events.js
          <feature>.errors.js
          <feature>.test.js
  frontend/
    src/
      app/                   # app shell, router, providers
      shared/                # generic ui components, hooks, utils (no feature logic)
      features/
        <feature>/
          index.js           # public exports of the feature
          pages/
          components/        # one folder per component
          hooks/
          api/               # this feature's API calls
          state/             # this feature's state
          <feature>.test.jsx
```
Planned features (one folder each, in both backend and frontend): `auth`, `users`, `purchases`, `sales`, `returns`, `exchanges`, `borrow`, `inventory`, `parties`, `customers`, `dashboard`, `reports`, `accounting`, `settings`, `backup`, `audit`.

## 5. Backend Rules

### Structure
1. Feature-based only. Never create top-level `controllers/`, `models/`, or `routes/` folders.
2. Layering inside a feature: routes → controller → service → model. Controllers handle HTTP only. Services hold business logic. Models define schema only.

### Feature isolation (a bug in one feature must not harm another)
1. A feature may import only from `shared/`, `core/`, or another feature's `index.js`. Never import another feature's internal files.
2. Never access another feature's Mongoose model or collection directly. Cross-feature references store the other document's `_id` only.
3. No circular dependencies between features. If A and B need each other, use events.
4. `shared/` holds no business logic and no models.
5. Wrap every async handler in `asyncHandler`. No unhandled rejections.
6. Each feature has its own router and error handling. Errors return `{ success: false, code, message }` and never leak stack traces.
7. `featureLoader` mounts each feature in its own try/catch. If one fails to load, log it, mount a `503 feature unavailable` route, and keep the rest running.
8. Non-critical side effects (audit log, reports) go through the event bus. Listener failures are caught and logged and never crash or block the caller.
9. Validate all input at the feature boundary in `*.validation.js`.
10. A change to one feature must not require edits to another feature's code or tests. If it does, the boundary is wrong: stop and ask.

### Data consistency
- When one action must update several collections (sale → stock + ledger + credit balance), the owning feature runs one **MongoDB transaction** and calls other features' public service methods with the session passed in.
- No partial writes. Any failure rolls back.
- Enforce roles on the server with auth middleware in each feature's routes. Never rely on hiding UI.

### Code
- `async/await`, one `AppError` class, consistent response shape.
- Config only from environment variables via `config/`. No hardcoded secrets.
- Passwords hashed. CSRF/CORS configured. Rate-limit auth routes.

## 6. Frontend Rules

### Component-based
1. Build every component **individually**: one folder per component (`ComponentName/index.jsx`, its styles, its test). One component, one responsibility.
2. Build small reusable pieces first (button, input, badge, table), then compose them into feature components, then pages.
3. Feature code stays in its feature folder. A feature never imports another feature's internal files, only its `index.js`.
4. Generic UI components live in `shared/` and contain no business logic or API calls.

### Update only what is necessary (never re-render the whole app)
1. Keep state as close as possible to the component that uses it. Do not put everything in global state.
2. Split context and store slices by feature. A change in one slice must not re-render unrelated components.
3. Use `React.memo`, `useMemo`, and `useCallback` where they stop real unnecessary re-renders, not by default everywhere.
4. Use stable `key`s, and virtualize or paginate long lists and tables (items, bills, ledgers).
5. Lazy-load pages with `React.lazy` and route-based code splitting.
6. Each component fetches or subscribes only to the data it needs. Prefer a data-fetching/cache layer (for example React Query) so updating one bill does not refetch everything.
7. Follow `vercel-react-best-practices` for async, bundle size, and render performance.

### UI
- Follow `DESIGN.md` exactly: tokens, components, and screens. Do not hardcode colors, spacing, or fonts; use the tokens.
- Show money with tabular numerals and consistent currency formatting.
- Destructive actions need a confirmation dialog. Hide or disable actions the user's role cannot perform (the server still enforces them).
- Every screen needs loading, empty, and error states.

## 7. Database Rules (MongoDB)
Use the `mongodb-schema-design` skill. Design from **access patterns** (the queries each FR needs), not from entities.

1. Before creating or changing a collection, list the queries it must serve, then design the schema and indexes.
2. Each collection is owned by exactly one feature.
3. **Embed** data that is always read together and bounded, but only inside the owning feature. **Reference** across features by `_id`. Never use unbounded arrays.
4. Store money as integers (paise) or Decimal128, never floats.
5. Add `$jsonSchema` or Mongoose validation, required fields, and enums for statuses (Paid, Partial, Pending, Overdue).
6. Add indexes for every frequent filter or sort (bill date, bill number, barcode, customer phone). No unnecessary indexes.
7. Barcodes are unique and sequential, enforced by a unique index and an atomic counter. Never reuse a barcode.
8. Purchase bills and sale bills keep a snapshot of price, tax, and party details at the time of sale, so later edits to parties or items do not change history.
9. Deletions are soft (moved to Deleted Bills), with no orphaned references.
10. Ledger and voucher entries stay balanced (debits equal credits). Corrections are made by reversal entries and recorded in the audit log.
11. Version schema changes and provide a migration for any change to existing data.
12. Document every collection in `Docs/DATA_MODEL.md`: purpose, owner feature, fields, indexes, relationships.

## 8. Domain Rules to Never Break (from requirements)
- Staff cannot delete records or change users, shop, printer, backup, import, or barcode-counter settings. Enforce on the server.
- The first Admin setup is allowed only when zero users exist. The last user or the signed-in user cannot be deleted or deactivated.
- A purchase bill can be deleted only if none of its units are sold.
- Supplier discount never lowers the intended retail price.
- Discounts never produce a negative item price or bill total.
- Credit bills auto-convert to Cash when fully paid upfront. Unpaid or partial bills past due date become Overdue.
- Return quantity can never exceed sold minus already returned.
- Legacy "Old Data" import validates first and rolls back fully on error.
- Stock, ledger, and credit balances must stay consistent after every sale, edit, return, exchange, and payment.

## 9. Process Rules for the Agent
1. Before building a feature, state: the FR IDs it covers, its folder, and its public exports. Wait for approval on large features.
2. Build one feature at a time. Do not touch other features unless asked.
3. Add a new feature by creating a new folder and registering it in `featureLoader` (backend) and the router (frontend). Do not edit existing features to do it.
4. Write tests with each feature. Run the feature's tests before reporting done.
5. Never add a library without asking. Never commit secrets or `.env` files.
6. Keep commits small and per feature. Message format: `feat(sales): add barcode scan billing (FR-09)`.
7. If a requirement is unclear or conflicts with this file, ask. Do not guess.
8. When finished, report: what was built, which FR IDs are covered, what is untested, and any assumptions.