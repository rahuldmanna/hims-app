# Hospital Information Management System (HIMS)

A full-stack Hospital Information Management System built with Next.js (App Router), TypeScript, Prisma, and PostgreSQL. The application supports outpatient (OPD) and inpatient (IPD) workflows across role-based hospital staff (`ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`).

- **Live Deployment:** https://hims-app-omega.vercel.app/
- **Repository:** https://github.com/rahuldmanna/hims-app
- **API Documentation:** [docs/API.md](docs/API.md)

---

## Tech Stack

- **Framework:** Next.js (App Router), React, TypeScript
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide Icons
- **Database & ORM:** PostgreSQL (Neon), Prisma ORM
- **Authentication & Security:** Custom JWT session cookies (`HttpOnly`, `SameSite=Lax`), `bcryptjs` password hashing, server-side RBAC guards
- **Validation:** Zod (shared client and server schemas)
- **Deployment:** Vercel + Neon Serverless PostgreSQL

---

## Core Modules & Engineering Highlights

1. **Role-Based Authentication & Access Control (RBAC)**
   - Enforces authentication in Next.js Middleware (`middleware.ts`) and verifies role permissions inside every Server Component and API route handler (`ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`).
2. **Patient Registration & Profile (`UHID`)**
   - Generates collision-safe Unique Health Identifiers (`UHID-YYYY-NNNNNN`) using an atomic counter inside a database transaction, and aggregates OPD consultations, IPD admissions, and billing ledgers on `/patients/[id]`.
3. **Doctor Directory & OPD Appointment Flow**
   - Prevents double-booking a doctor's active time slot and enforces valid status transitions (`BOOKED` → `CONFIRMED` → `CHECKED_IN` → `COMPLETED`, plus `CANCELLED`).
4. **Clinical Consultations**
   - Records presenting symptoms, diagnosis, visit notes, patient advice, and prescriptions while atomically marking the linked appointment `COMPLETED`.
5. **Wards, Beds & Race-Safe IPD Admissions**
   - Allocates beds inside a Prisma `$transaction` using a conditional `updateMany` predicate (`status = 'AVAILABLE'`) so concurrent requests cannot double-book the same bed.
6. **Itemized Billing & Payments in Integer Paise**
   - Stores and calculates all line items, discounts, taxes, payments, and balances as integer **paise** (`Int`) on the server to prevent floating-point rounding errors.
7. **Discharge Guard & Audited Admin Override**
   - Blocks discharge when linked or open patient bills have unpaid balances (`balancePaise > 0`), releases the bed to `AVAILABLE` and marks the admission `DISCHARGED` in a single atomic transaction, and logs any `ADMIN` balance override to `AuditLog`.
8. **Operational Dashboard**
   - Displays live hospital KPIs (total patients, today's appointments, occupied/available beds, active admissions, pending dues) with searchable, status-filterable reports.

---

## Seeded Demo Credentials

All seeded demo accounts use the password: **`DemoPass@123`**

| Role          | Name               | Email                  | Primary Access                                                                                               |
| :------------ | :----------------- | :--------------------- | :----------------------------------------------------------------------------------------------------------- |
| **ADMIN**     | Dr. Rohan Kulkarni | `admin@hims.local`     | Full access across all modules, ward creation, patient deletion, audited discharge override                  |
| **RECEPTION** | Meera Nair         | `reception@hims.local` | Patient registration/edits, appointment booking, bed status, IPD admissions, billing, standard discharge     |
| **DOCTOR**    | Dr. Kavita Nair    | `doctor@hims.local`    | View patients/beds/bills, update appointment status, record clinical consultations, IPD admissions/discharge |
| **BILLING**   | Suresh Iyer        | `billing@hims.local`   | Create bills, add itemized charges, record full/partial payments, view patient & admission records           |

_(Note: All seeded users, patients, and clinical records are synthetic test data.)_

---

## Environment Variables

Create a `.env` file in the project root (see `.env.example`) with the following variables:

| Variable       | Required | Description                                                                                     |
| :------------- | :------- | :---------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | Yes      | PostgreSQL pooled connection string (e.g., Neon `-pooler` URL) used by Prisma Client at runtime |
| `DIRECT_URL`   | Yes      | PostgreSQL direct connection string used by Prisma CLI for migrations (`prisma migrate`)        |
| `AUTH_SECRET`  | Yes      | Secret key (minimum 32 characters) used to sign and verify JWT session cookies                  |
| `BILL_TAX_BPS` | No       | Optional integer tax rate in basis points (defaults to `0`; e.g., `500` = 5% tax)               |

---

## Local Setup & Running

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/rahuldmanna/hims-app.git
   cd hims-app
   npm install
   ```

---

## End-to-End Verification Flow

1. Sign in as `reception@hims.local` (`DemoPass@123`) and register a new patient on `/patients` (auto-generates a `UHID-2026-NNNNNN` ID).
2. Book an appointment on `/appointments` and advance its status through `Confirmed` → `Checked-in`.
3. Sign in as `doctor@hims.local`, open **Consult** on the appointment, and save diagnosis, notes, and prescription items (marks the visit `Completed`).
4. Sign in as `reception@hims.local`, admit the patient on `/admissions` to an `AVAILABLE` bed (e.g., `GW-101` or `PW-201`), and confirm `/beds` shows the bed as `OCCUPIED`.
5. Sign in as `billing@hims.local` (`DemoPass@123`) to create a bill on `/billing` and add itemized room/bed and consultation charges, then switch to `reception@hims.local` and verify the unpaid balance guard blocks discharge on `/discharge`.
6. Sign in as `billing@hims.local` to record full payment on `/billing` (`paymentStatus` updates to `PAID` with `₹0.00` balance), then sign in as `reception@hims.local` (or `admin@hims.local`) to complete discharge on `/discharge` and confirm the bed returns to `AVAILABLE`.

---

## Walkthrough Screenshots

| Step                                       | Screen                                   | Preview                                                                                         |
| :----------------------------------------- | :--------------------------------------- | :---------------------------------------------------------------------------------------------- |
| **1. Dashboard Overview**                  | `/` (`reception@hims.local`)             | ![Dashboard Overview](docs/screenshots/01-login-dashboard.png)                                  |
| **2. Patient Registration & UHID**         | `/patients` (`reception@hims.local`)     | ![Patient Registration & UHID](docs/screenshots/02-patient-registration-uhid.png)               |
| **3. Appointment Booking & Check-in**      | `/appointments` (`reception@hims.local`) | ![Appointment Booking & Check-in](docs/screenshots/03-appointment-booked-checked-in.png)        |
| **4. Doctor Consultation**                 | `/appointments` (`doctor@hims.local`)    | ![Doctor Consultation](docs/screenshots/04-doctor-consultation-completed.png)                   |
| **5. IPD Admission**                       | `/admissions` (`reception@hims.local`)   | ![IPD Admission](docs/screenshots/05-ipd-admission.png)                                         |
| **6. Bed Marked Occupied**                 | `/beds` (`reception@hims.local`)         | ![Bed Marked Occupied](docs/screenshots/06-bed-occupied.png)                                    |
| **7. Itemized Billing**                    | `/billing` (`billing@hims.local`)        | ![Itemized Billing](docs/screenshots/07-billing-itemized-charges.png)                           |
| **8. Unpaid Balance Discharge Guard**      | `/discharge` (`reception@hims.local`)    | ![Unpaid Balance Discharge Guard](docs/screenshots/08-discharge-unpaid-guard.png)               |
| **9. Full Payment (`PAID`)**               | `/billing` (`billing@hims.local`)        | ![Full Payment Recorded](docs/screenshots/09-billing-full-payment-paid.png)                     |
| **10. Discharge Completed & Bed Released** | `/discharge` (`reception@hims.local`)    | ![Discharge Completed & Bed Released](docs/screenshots/10-discharge-completed-bed-released.png) |

---

## Known Limitations & Future Improvements

- **Single-Facility Scope:** Designed around a single hospital branch; multi-branch tenant isolation is not included.
- **Flat Bed Billing vs. Automated Per-Diem Accrual:** Room and bed charges are added as explicit line items rather than accrued automatically via a nightly background cron job.
- **Basic Print/Export:** Bills and discharge summaries are viewable in the web UI and patient profile; dedicated PDF invoice/discharge summary generation is planned next.
- **Audit Log Viewer UI:** `AuditLog` entries for admin discharge overrides are persisted in PostgreSQL, though a dedicated `/audit-logs` UI screen is not yet exposed.

---

## AI Usage Disclosure

AI coding assistance was used selectively during development for boilerplate scaffolding, Prisma schema review, and refining TypeScript/Next.js validation and error-handling patterns. All architecture decisions, database transaction guards, RBAC rules, integer-paise billing logic, and end-to-end verification were reviewed, tested, and validated manually.
