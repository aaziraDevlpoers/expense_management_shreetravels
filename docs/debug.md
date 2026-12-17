# Debugging & Troubleshooting Notes — Driver Hisob

1. **PowerShell `npm` Execution Policy Error (`npm.ps1 cannot be loaded`)**:
   - **Cause**: Windows PowerShell `Restricted` execution policy blocks `D:\npm.ps1`.
   - **Fix**: Use `npm.cmd` and `npx.cmd` instead of `npm` / `npx`, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

2. **`401 Invalid username or password` on Fresh DB**:
   - **Cause**: `User` table was not seeded yet, or 5 failed attempts triggered `LoginAttempt` rate limiting (`429`).
   - **Fix**: Run `npm.cmd run db:seed`. Default credentials: `admin` / `Admin@12345`, `bpo1` / `Bpo@12345`.

3. **`409 Active Session Already Exists`**:
   - **Cause**: Single-active-session policy rejects a second concurrent login.
   - **Fix**: Log out from the other device/browser, or have an Admin click **Revoke Session** in `/staff`.

4. **`Network error. Please try again.` / `500` on `/api/*`**:
   - **Cause**: Frontend on `:3000` is running, but `backend` on `:4000` is stopped (or an older root `node` process is occupying `:3000`).
   - **Fix**: Ensure both `npm.cmd run dev:backend` (port `4000`) and `npm.cmd run dev:frontend` (port `3000`) are running.

5. **Prisma `EPERM: operation not permitted, rename ... query_engine-windows.dll.node`**:
   - **Cause**: Running `prisma generate` while the backend Node process holds a lock on the Prisma query engine DLL.
   - **Fix**: Stop the backend process on port `4000`, run `npx.cmd prisma generate`, then restart the backend.

6. **Slow First-Visit Page Switching in `next dev`**:
   - **Cause**: `next dev` compiles routes on-demand on first visit.
   - **Fix**: Build and run production frontend (`npm.cmd run build:frontend` then `npm.cmd --prefix frontend run start`) for pre-compiled navigation.
