# Changelog — Driver Hisob

1. **Initial Full-Stack System**:
   - Implemented Next.js App Router + Prisma + PostgreSQL system matching all 5 sheets of `Driver Hisob - Master Sheet Template.xlsx` (`Quick_Entry_Form`, `Master_Entries`, `Lists`, `Single_Driver_Ledger`, `Driver_Summary`).
   - Added `decimal.js` financial engine, row-level `FOR UPDATE` ledger recalculation, Excel import/export, PDF export, Audit Logs, and Admin/BPO dashboards.
   - Added unit tests (`vitest`) for financial parity, Zod validation, and Excel import validation/duplicate detection.

2. **Database Seeds**:
   - Added `prisma/seed.ts` (`admin`, `bpo1`, default `AppSetting` records).
   - Added `prisma/seed-demo.ts` (10 drivers, 8 vehicles, `bpo2`, 12 trip entries, 14 audit logs for testing).

3. **Frontend / Backend / Shared Restructuring**:
   - Separated codebase into `frontend/` (Next.js on port `3000`), `backend/` (Express + Prisma on port `4000`), and `shared/` (`types` + `createFinanceHelpers`).
   - Configured Next.js `/api/*` rewrite proxy to `BACKEND_URL`.

4. **Navigation Performance & Security Hardening**:
   - Cached authenticated user in `AppShell.tsx` to eliminate the page-switch `"Loading workspace..."` waterfall.
   - Added `helmet`, global `/api` rate limiting, `TRUST_PROXY` support, per-username + per-IP login rate limiting, production `SESSION_SECRET` enforcement, Excel formula injection sanitization, and `.xlsx` ZIP magic-byte upload validation; upgraded `multer` to `^2.0.0`.

5. **Admin CRUD, CORS & Auth UX**:
   - Added Admin `DELETE` endpoints and UI buttons (with `409` protection if financial/audit history exists) for Drivers, Vehicles, and BPO Staff.
   - Added multi-origin CORS (`FRONTEND_ORIGIN`) and `COOKIE_SAME_SITE="none"` support.
   - Added **Show Password** toggles, **Forgot Password** (`/forgot-password`), **Reset Password** (`/reset-password`), and logged-in **Change Password** modal (`AppShell.tsx`) backed by `PasswordResetToken`.
   - Added explicit balance meaning labels (`Driver owes us` / `We owe driver` / `Settled`).

6. **Workspace Cleanup**:
   - Removed duplicate `docs/API.md` (superseded by `docs/api_reference.md`), unused frontend scaffold files (`AuthContext.tsx`, `useAuth.ts`, `services/api.ts`, `utils/format.ts`), and leftover pre-restructure root `.next/` and `node_modules/` folders.
   - Added `import "dotenv/config"` to `backend/prisma/seed.ts` and `backend/prisma/seed-demo.ts` so `.env` variables (`DATABASE_URL`, `SEED_ADMIN_PASSWORD`, `SEED_BPO_PASSWORD`) always load when run via `tsx`.

7. **Automated Testing & CI Suite**:
   - Added isolated PostgreSQL test database (`driver_hisob_test`, `backend/.env.test`, `backend/tests/helpers/test-db.ts`) and `app.ts` / `server.ts` split for Supertest.
   - Added backend API integration tests (`auth.integration.test.ts`, `rbac-and-crud.integration.test.ts`, `ledger-and-audit.integration.test.ts`) and security helper unit tests.
   - Added frontend component tests (`MoneyCell.test.tsx`, `QuickEntryForm.test.tsx`) with Vitest + Testing Library, fixing missing `getBalanceMeaning` / `showLabel` exports and `React` import in `MoneyCell.tsx`.
   - Added Playwright E2E suite (`e2e/app.spec.ts`) and GitHub Actions workflow (`.github/workflows/test.yml`).
   - Fixed `backend/package.json` `start` script path to `node dist/backend/src/server.js`.
   - Added `driver_hisob_test` safety guard in `backend/tests/helpers/test-db.ts` and set `reuseExistingServer: false` in `playwright.config.ts` so tests can never truncate the dev database.
   - Isolated Playwright E2E tests onto dedicated ports (`3001`/`4001`) and added a `NODE_ENV === "test"` DB guard in `backend/src/app.ts`.
   - Added wildcard `FRONTEND_ORIGIN` matching and automatic `https://*.trycloudflare.com` allowance in non-production mode for Cloudflare Tunnel previews.
   - Updated single-active-session policy so logging in from a new device automatically revokes/logs out the previous active device instead of blocking with `409`.
   - Added `backend/api/index.ts`, `backend/vercel.json`, and `postinstall: prisma generate` for Vercel Express serverless deployment.
   - Replaced `DA PAY` (`daPay`) with `START KM` (`startKm`) across Prisma schema, backend APIs, Excel/PDF exports, frontend forms/tables/dashboards, and tests (`START KM` is an odometer reading excluded from rupee balance calculations).
   - Updated `QuickEntryForm.tsx` to display the last 10 entries in the recent entries preview (showing global last 10 entries from `/api/entries` when no driver is selected, or the selected driver's last 10 entries, including the `START KM` column).
   - Redesigned `QuickEntryForm.tsx` with a clean English layout: 4-column top row (`Driver`, `Car`, `Date`, `Trip Details`), green `Advances (Jama)` panel (`Office Advance`, `Customer Advance`), rose `Expenses, Start KM & Cash Jama` panel, live formula calculation bar, 4 summary KPI cards, and color-tinted `Recent Entries — Last 10` table.
   - Restricted password changes to Admin only: blocked BPO access to `/api/auth/change-password`, `/api/auth/forgot-password`, and `/api/auth/reset-password` (`403`), hid the sidebar Change Password button from BPO users, and required Admin credential verification (`adminPassword`) on `PATCH /api/users/:id` and in `/staff` when changing any employee's password (without needing the employee's current password).
   - Added `CopyEntryButton` component (`frontend/src/components/CopyEntryButton.tsx`) and integrated a Copy action button into the `ACTIONS` column on both Individual Driver Ledger (`/drivers/[id]`) and Master Entries (`/master-entries`) to copy a single entry's formatted details to the clipboard.
   - Updated all frontend tables (`Master Entries`, `Individual Driver Ledger`, `QuickEntryForm`, `Driver Summary`, `Drivers`, `Audit Logs`, `Reports`, `Dashboard`, `Excel Import`) to fit cleanly on screen without horizontal scrolling for both Admin and BPO users.
   - Updated `CopyEntryButton.tsx` clipboard format to output the compact WhatsApp-ready breakdown (`DATE`, `NAME`, `PREV BAL`, `OFF ADV`, `CUST ADV`, `FUEL`, `TOLL /P`, `DA`, `OTHER`, `CASH JAMA`, `BALANCE`).
   - Renamed `Quick Entry` to `Drivers Entry` across navigation, dashboard, and page titles, and added a new `Car Entry` module (`/car-entry`, `CarEntry` Prisma model, `/api/car-entries` CRUD endpoints) with Unified Entry Box (`Trip Entry (Sale + Purchase)` & `Fixed Monthly Expense`), 4 KPI cards, CSV export, and Unified Statement table in English.
   - Added `OfficeExpense` Prisma model, `/api/office-expenses` CRUD endpoints, `/office-expenses` page (Maintenance, Papers, Rent & Bills, Operating Pay, Salaries, Loans/EMI, Outside Car Sale), `GET /api/reports/company-sheet`, and two new tabs in `/reports` (`Company Monthly Sheet (9 Sections)` and `Particular Car Sheet`) with demo seed data.
   - Unified the `/reports` Company Monthly Sheet and Particular Car Sheet styling to match the existing `#234675` navy + slate + `#D8E2F8` application theme.
   - Updated `getCompanyReport` so entries from all 3 forms (`Drivers Entry`, `Car Entry` Trip & Fixed, and `Office Expenses`) always aggregate directly into their corresponding sections of the 9-section Company Monthly Report.
   - Applied unified theme enhancements: standardized `#234675` navy accents across `Car Entry`, `Drivers Entry`, `Dashboard`, and `AppShell`; added subtle zebra striping (`.zebra-rows`) on dense reports; and added `@media print` (`.no-print`) styles for clean Print / PDF output.
   - Extended semantic emerald (advances/sales), rose (expenses), and sky (cash jama) column header tinting from `Drivers Entry` and `Car Entry` to `Individual Driver Ledger`, `Master Entries`, `Driver Summary`, and `Reports`.
   - Hardened security on `CarEntry`, `OfficeExpense`, and `CompanyReport`: restricted `DELETE /api/car-entries/:id` and `DELETE /api/office-expenses/:id` to Admin only (`403` for BPO), validated foreign `vehicleId` references, constrained `extraData` Zod schema, clamped `fuelRate`, and added CSV formula-injection sanitization in `car-entry/page.tsx`.
   - Redesigned the entire application theme using central CSS design tokens (`#2B1E3F` plum sidebar, `#F2A81D` marigold active indicator, `#5B3A8E` primary, `#F6F5F8` page background, `#137A4B` / `#C2333D` money colors), `IBM Plex Sans` typography with Indian number formatting (`-₹6,668`), sticky single-line table headers, and faster navigation caching.
