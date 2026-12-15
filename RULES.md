# Project Rules

## Stack & Architecture

- Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui.
- Prisma + PostgreSQL (use pooled connection string at runtime, direct URL for migrations).
- Zod for input validation; bcrypt for password hashing; server-side cookie/session auth.
- Enforce role permissions on the server (`requireRole(...)`) in every protected route/action—never rely on hiding UI buttons alone.

## Data Integrity Rules

- **Money:** Store and compute currency in integer paise on the server; never use floating-point math for totals or balances.
- **Bed allocation:** Allocate beds inside a database transaction using a conditional update (`status: 'AVAILABLE'`) and fail if no row is updated.
- **Discharge:** Block discharge when outstanding balance > 0 unless an Admin override is explicitly recorded with a reason in an audit log.
- **Discharge transaction:** Update admission status to `DISCHARGED`, release bed to `AVAILABLE`, and create the discharge record in one transaction.
- **Appointments:** Prevent duplicate active bookings for the same doctor and time slot (ignoring cancelled appointments).
- **UHID:** Auto-generate unique patient IDs (e.g., `UHID-2026-000001`).

## Workflow & Git Rules

- Build in vertical slices (schema -> server logic/API -> UI -> check), one module at a time.
- Never commit `.env`, secrets, credentials, or real patient data (keep `.env.example` with placeholders only).
- Run `npm run lint` and `npm run build` before committing.
- Commit only reviewed changes using conventional commits (`feat:`, `fix:`, `chore:`, `docs:`).
