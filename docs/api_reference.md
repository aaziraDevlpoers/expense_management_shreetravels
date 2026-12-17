# API Reference — Driver Hisob

Base URL: `http://localhost:4000/api` (proxied via `http://localhost:3000/api/*` in `frontend/next.config.ts`).  
Authentication: HTTP-only cookie `dh_session` (HMAC-SHA256 hashed token stored in `Session` table).

## Health
- `GET /api/health` — Public health check. Returns `{"status": "ok"}`.

## Authentication & Password Management
- `POST /api/auth/login` — Body: `{ username, password }`. Rate-limited (`LOGIN_MAX_ATTEMPTS` per `(username, ip)` and `2x` per `username`). Enforces single active session by automatically revoking any previous active session for that user. Sets `dh_session` cookie.
- `POST /api/auth/logout` — Revokes current `Session` (`revokedAt`) and clears `dh_session` cookie.
- `GET /api/auth/me` — Returns `{ user, session }` or `401`.
- `POST /api/auth/change-password` — Auth: `ADMIN`, `BPO`. Body: `{ currentPassword, newPassword }`. Verifies current password, updates hash, logs `USER_UPDATE`.
- `POST /api/auth/forgot-password` — Public. Body: `{ identifier }`. Creates 15-min `PasswordResetToken` (hashed) and logs `USER_UPDATE` in `AuditLog`. Returns `devResetToken` only when `NODE_ENV !== "production"`.
- `POST /api/auth/reset-password` — Public. Body: `{ token, newPassword }`. Consumes token (`usedAt`), updates password, revokes active sessions.

## Staff / Users
- `GET /api/users` — Auth: `ADMIN`, `BPO`. Lists staff accounts (`ADMIN` also sees `email` and active `sessions`).
- `POST /api/users` — Auth: `ADMIN`. Body: `{ username, email?, name, password, role }`.
- `PATCH /api/users/:id` — Auth: `ADMIN`. Updates `name`, `email`, `role`, `isActive`, or `password`. Deactivating revokes active sessions.
- `DELETE /api/users/:id` — Auth: `ADMIN`. Deletes staff account if no trip entries or audit history exist (`409` otherwise). Cannot delete self.
- `POST /api/users/:id/revoke-session` — Auth: `ADMIN`. Revokes active sessions for `:id`.

## Drivers
- `GET /api/drivers` — Auth: `ADMIN`, `BPO`. Query: `status`, `search`. Returns all drivers with `tripCount`, `totals`, and `netBalance`.
- `POST /api/drivers` — Auth: `ADMIN`. Creates driver (`driverCode` auto-generated if omitted).
- `GET /api/drivers/:id` — Auth: `ADMIN`, `BPO`. Query: `search`, `fromDate`, `toDate`, `vehicleId`, `sortDir`, `page`, `pageSize`. Returns `{ driver, summary, ledger }`.
- `PATCH /api/drivers/:id` — Auth: `ADMIN`. Updates driver details, status, or `openingBalance` (triggers `recalculateDriverLedger` + `OPENING_BALANCE_UPDATE` audit log).
- `DELETE /api/drivers/:id` — Auth: `ADMIN`. Deletes driver if `tripEntries === 0` (`409` otherwise).

## Vehicles
- `GET /api/vehicles` — Auth: `ADMIN`, `BPO`. Query: `status`, `search`.
- `POST /api/vehicles` — Auth: `ADMIN`. Creates vehicle with unique `registrationNumber`.
- `PATCH /api/vehicles/:id` — Auth: `ADMIN`. Updates vehicle details or status.
- `DELETE /api/vehicles/:id` — Auth: `ADMIN`. Deletes vehicle if `tripEntries === 0` (`409` otherwise).

## Trip Entries (Master & Ledger)
- `GET /api/entries` — Auth: `ADMIN`, `BPO`. Query: `search`, `driverId`, `vehicleId`, `createdById`, `fromDate`, `toDate`, `sortBy`, `sortDir`, `page`, `pageSize`. Returns `{ entries, totals, pagination }`.
- `POST /api/entries` — Auth: `ADMIN`, `BPO`. Validates active driver & vehicle, guards against 15s duplicate submissions, computes `tripBalance`, locks `Driver` row (`FOR UPDATE`), recalculates `runningBalance`, logs `CREATE`.
- `GET /api/entries/:id` — Auth: `ADMIN`, `BPO`. Returns entry + `auditLogs`.
- `PATCH /api/entries/:id` — Auth: `ADMIN`, `BPO`. Requires `reason`. Updates entry, recalculates affected driver ledger(s), logs `UPDATE` with `previousValues` & `updatedValues`.
- `POST /api/entries/:id/reverse` — Auth: `ADMIN`, `BPO`. Requires `reason`. Marks original `isReversed = true`, creates offsetting negated `TripEntry`, recalculates ledger, logs `REVERSE`.

## Summaries, Dashboard, Reports, Audit, Settings & Import/Export
- `GET /api/summary` — Auth: `ADMIN`, `BPO`. Query: `fromDate`, `toDate`, `search`, `status`.
- `GET /api/dashboard` — Auth: `ADMIN`, `BPO`. Query: `fromDate`, `toDate`.
- `GET /api/reports` — Auth: `ADMIN`, `BPO`. Returns `driverWise`, `vehicleWise`, `dateWise`, and (Admin-only) `bpoActivity`.
- `GET /api/audit` — Auth: `ADMIN`. Query: `action`, `entityType`, `userId`, `fromDate`, `toDate`, `search`, `page`, `pageSize`.
- `GET /api/settings` — Auth: `ADMIN`, `BPO`.
- `PATCH /api/settings` — Auth: `ADMIN`.
- `POST /api/import/excel` — Auth: `ADMIN`. Multipart `.xlsx` upload (`file`, `mode=preview|confirm`). Validates `.xlsx` extension & `PK\x03\x04` magic bytes.
- `GET /api/export/excel` — Auth: `ADMIN`, `BPO`. Query: `type=master|summary|ledger`, `driverId`, `vehicleId`, `fromDate`, `toDate`.
- `GET /api/export/pdf` — Auth: `ADMIN`, `BPO`. Query: `type=summary|ledger`, `driverId`, `fromDate`, `toDate`.
    