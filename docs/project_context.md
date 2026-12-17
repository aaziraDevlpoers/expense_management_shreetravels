# Project Context — Driver Hisob

## Overview
**Driver Hisob** is a centralized web-based **Driver Expense Tracking & Audit Management System** built for travel agencies to replace manual Excel workbooks (`Driver Hisob - Master Sheet Template.xlsx`).

## Architecture
- **`frontend/`**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4. Proxies `/api/*` to `BACKEND_URL` (`http://localhost:4000`) via `next.config.ts` rewrites, or calls `NEXT_PUBLIC_API_URL` directly with `credentials: "include"`.
- **`backend/`**: Express + Node.js + TypeScript + Prisma ORM + PostgreSQL. Handles all business logic, authentication, single-session enforcement, Decimal calculations, Excel/PDF generation, and audit logging.
- **`shared/`**: Shared TypeScript types (`shared/types/index.ts`) and `createFinanceHelpers(Decimal)` (`shared/utils/finance.ts`) used by both `backend/` and `frontend/`.

## Roles & Access Rules
- **ADMIN**: Full access — create/edit/deactivate/delete BPO staff, drivers, and vehicles; manage opening balances; view all ledgers, master entries, reports, audit logs, Excel import, and settings; revoke active user sessions.
- **BPO**: Centralized access to **every** driver (no driver-to-BPO assignment system exists). Can view all drivers, ledgers, summaries, and master entries; add trip entries; edit/reverse historical entries (with mandatory audit reason); export Excel/PDF. Cannot access Admin-only routes (`/staff`, `/vehicles`, `/import`, `/audit`, `/settings` writes).
- **Drivers**: Managed database records only — no login accounts.

## Core Financial Rules
- **Trip Balance**: `(OFF ADV + CUST ADV) - (FUEL + TOLL/P + OTHER + DA + CASH JAMA)` *(Note: `START KM` is an odometer reading and is excluded from financial calculations).*
- **Running Balance**: `Opening Balance + Cumulative Trip Balances` (ordered by `date ASC, createdAt ASC, id ASC`).
- **Balance Meaning**:
  - **Positive (`+`)**: Driver owes the agency money (**Driver owes us**).
  - **Negative (`-`)**: Agency owes the driver money (**We owe driver**).
  - **Zero (`0`)**: **Settled**.
- **Precision**: Stored in PostgreSQL `Decimal(14, 2)` and calculated with `decimal.js` (`ROUND_HALF_UP`). Concurrent writes per driver are serialized with `SELECT ... FOR UPDATE` on the `Driver` row.
