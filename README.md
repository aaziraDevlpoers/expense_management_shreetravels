# Driver Hisob — Driver Expense Tracking & Audit Management System

Centralized web-based Driver Expense Tracking, Ledger & Audit Management System for travel agencies, organized into independent `frontend/`, `backend/`, and `shared/` modules.

## Project Structure

```text
PROJECT/
├── frontend/          # Next.js (App Router), React, TypeScript, Tailwind CSS
├── backend/           # Express + Node.js + TypeScript API, Prisma ORM, PostgreSQL
├── shared/            # Shared TypeScript types and Decimal financial utilities
├── docs/              # API documentation
└── package.json       # Workspace helper scripts
```

## Local Setup

1. **Configure Backend Environment**:
   Ensure `backend/.env` is configured (see `backend/.env.example`) with your PostgreSQL `DATABASE_URL` and `SESSION_SECRET`.

2. **Install Dependencies**:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

3. **Run Migrations & Seed**:
   ```bash
   cd backend
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   # Optional demo data:
   npm run db:seed:demo
   ```

4. **Run Both Servers**:
   - Terminal 1 (Backend on `http://localhost:4000`):
     ```bash
     npm run dev:backend
     ```
   - Terminal 2 (Frontend on `http://localhost:3000`, proxies `/api/*` to backend):
     ```bash
     npm run dev:frontend
     ```

5. **Run Automated Tests**:
   ```bash
   npm test
   ```
