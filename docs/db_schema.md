# Database Schema — Driver Hisob

ORM: Prisma (`backend/prisma/schema.prisma`) | Database: PostgreSQL

## Enums
- `UserRole`: `ADMIN`, `BPO`
- `RecordStatus`: `ACTIVE`, `INACTIVE`
- `AuditAction`: `CREATE`, `UPDATE`, `REVERSE`, `OPENING_BALANCE_UPDATE`, `DRIVER_CREATE`, `DRIVER_UPDATE`, `VEHICLE_CREATE`, `VEHICLE_UPDATE`, `USER_CREATE`, `USER_UPDATE`, `IMPORT`, `SETTINGS_UPDATE`, `SESSION_REVOKE`, `LOGIN`, `LOGOUT`

## Models

### `User`
- `id` (PK, cuid), `username` (unique), `email` (unique, nullable), `name`, `passwordHash`, `role` (`UserRole`), `isActive` (Boolean), `createdAt`, `updatedAt`.
- Index: `(role, isActive)`.

### `Session`
- `id` (PK), `tokenHash` (unique), `userId` (FK -> `User`, Cascade), `expiresAt`, `revokedAt` (nullable), `ipAddress`, `userAgent`, `createdAt`.
- Index: `(userId, revokedAt, expiresAt)`. Enforces single active session per account.

### `PasswordResetToken`
- `id` (PK), `tokenHash` (unique), `userId` (FK -> `User`, Cascade), `expiresAt`, `usedAt` (nullable), `createdAt`.
- Index: `(userId, expiresAt)`.

### `LoginAttempt`
- `id` (PK), `identifier`, `ipAddress`, `success`, `createdAt`.
- Index: `(identifier, ipAddress, createdAt)`. Powers DB-backed login rate limiting.

### `Driver`
- `id` (PK), `driverCode` (unique, e.g. `DRV-001`), `name` (unique), `contactNumber`, `address`, `joiningDate` (`Date`), `openingBalance` (`Decimal(14,2)`), `status` (`RecordStatus`), `remarks`, `createdAt`, `updatedAt`.
- Index: `(status, name)`.

### `Vehicle`
- `id` (PK), `vehicleCode` (unique, e.g. `VEH-001`), `registrationNumber` (unique), `vehicleType`, `status` (`RecordStatus`), `details`, `createdAt`, `updatedAt`.
- Index: `(status, registrationNumber)`.

### `TripEntry`
- `id` (PK), `entryCode` (unique, e.g. `ENT-00001`), `date` (`Date`), `driverId` (FK -> `Driver`, Restrict), `vehicleId` (FK -> `Vehicle`, Restrict), `tripDetails`, `offAdv`, `custAdv`, `startKm` (`Decimal(12,2)` odometer reading, non-financial), `fuel`, `tollParking`, `other`, `da`, `cashJama`, `tripBalance`, `runningBalance` (all financial fields `Decimal(14,2)`), `remark`, `isReversed`, `reversedEntryId`, `createdById` (FK -> `User`, Restrict), `updatedById` (FK -> `User`, Restrict), `createdAt`, `updatedAt`.
- Indexes: `(driverId, date, createdAt)`, `(date)`, `(vehicleId)`, `(createdById)`.

### `AuditLog`
- `id` (PK), `userId` (FK -> `User`, Restrict), `userName`, `userRole`, `action` (`AuditAction`), `entityType`, `entityId`, `tripEntryId` (FK -> `TripEntry`, SetNull), `previousValues` (`Json`), `updatedValues` (`Json`), `reason`, `createdAt`.
- Indexes: `(entityType, entityId)`, `(tripEntryId)`, `(userId)`, `(createdAt)`.

### `AppSetting`
- `key` (PK), `value`, `updatedById`, `updatedAt`.
