# HIMS API Reference

All API routes live under `/api/*` using Next.js App Router Route Handlers.

## Authentication & RBAC

Protected endpoints verify the `hims_session` `HttpOnly` JWT cookie (`HS256`, 7-day expiry) using `requireRouteRole([...allowedRoles])`.

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **`401 Unauthorized`:** Missing or invalid session cookie (`{ "error": "Unauthorized" }`)
- **`403 Forbidden`:** Authenticated user lacks a required role (`{ "error": "Forbidden: insufficient role permissions" }`)

## Error Format & Common Status Codes

All route handlers parse JSON bodies with `parseJsonBody(req)` and catch exceptions with `handleApiError(err, fallbackMessage, contextLabel)` so errors return JSON without stack traces:

| Status | Meaning                                                                                                        | Example Payload                                                                                     |
| :----- | :------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| `400`  | Malformed JSON, Zod validation error, or invalid date/amount                                                   | `{ "error": "Invalid JSON request body" }` or `{ "error": "Validation failed", "issues": { ... } }` |
| `401`  | Unauthenticated or invalid credentials                                                                         | `{ "error": "Unauthorized" }`                                                                       |
| `403`  | Insufficient role permissions                                                                                  | `{ "error": "Forbidden: insufficient role permissions" }`                                           |
| `404`  | Record not found (including Prisma `P2025`)                                                                    | `{ "error": "Requested record was not found" }`                                                     |
| `409`  | Unique/FK conflict (`P2002` / `P2003`), bed/slot conflict, invalid state transition, or unpaid discharge block | `{ "error": "A record with this unique value already exists" }`                                     |
| `500`  | Unhandled server error                                                                                         | `{ "error": "<fallbackMessage>" }`                                                                  |

---

## Endpoints Summary

| Method   | Path                            | Allowed Roles                             | Description                                                |
| :------- | :------------------------------ | :---------------------------------------- | :--------------------------------------------------------- |
| `POST`   | `/api/auth/login`               | Public                                    | Sign in and set `hims_session` cookie                      |
| `POST`   | `/api/auth/logout`              | Public                                    | Clear `hims_session` cookie                                |
| `GET`    | `/api/auth/me`                  | Authenticated                             | Return current session user                                |
| `GET`    | `/api/patients`                 | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List/search patients (`?q=`)                               |
| `POST`   | `/api/patients`                 | `ADMIN`, `RECEPTION`                      | Register patient & auto-generate UHID                      |
| `GET`    | `/api/patients/[id]`            | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | Get single patient by ID                                   |
| `PATCH`  | `/api/patients/[id]`            | `ADMIN`, `RECEPTION`                      | Update patient demographics                                |
| `DELETE` | `/api/patients/[id]`            | `ADMIN`                                   | Delete patient (blocked if linked records exist)           |
| `GET`    | `/api/doctors`                  | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List/filter doctors (`?q=&department=`)                    |
| `POST`   | `/api/doctors`                  | `ADMIN`, `RECEPTION`                      | Create doctor profile                                      |
| `PATCH`  | `/api/doctors/[id]`             | `ADMIN`, `RECEPTION`                      | Update doctor profile or active status                     |
| `GET`    | `/api/appointments`             | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List appointments                                          |
| `POST`   | `/api/appointments`             | `ADMIN`, `RECEPTION`                      | Book appointment (prevents slot conflicts)                 |
| `PATCH`  | `/api/appointments/[id]/status` | `ADMIN`, `RECEPTION`, `DOCTOR`            | Transition appointment status                              |
| `GET`    | `/api/consultations`            | `ADMIN`, `DOCTOR`, `RECEPTION`, `BILLING` | List consultations (`?appointmentId=`)                     |
| `POST`   | `/api/consultations`            | `ADMIN`, `DOCTOR`                         | Save consultation & mark appointment `COMPLETED`           |
| `GET`    | `/api/wards`                    | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List wards with beds                                       |
| `POST`   | `/api/wards`                    | `ADMIN`                                   | Create ward                                                |
| `GET`    | `/api/beds`                     | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List beds (`?status=&wardId=`)                             |
| `POST`   | `/api/beds`                     | `ADMIN`, `RECEPTION`                      | Add bed to ward                                            |
| `PATCH`  | `/api/beds/[id]/status`         | `ADMIN`, `RECEPTION`                      | Update bed status (`AVAILABLE`, `CLEANING`, `MAINTENANCE`) |
| `GET`    | `/api/admissions`               | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List IPD admissions (`?status=ADMITTED\|DISCHARGED`)       |
| `POST`   | `/api/admissions`               | `ADMIN`, `RECEPTION`, `DOCTOR`            | Admit patient & atomically claim `AVAILABLE` bed           |
| `GET`    | `/api/bills`                    | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List bills with items and payments                         |
| `POST`   | `/api/bills`                    | `ADMIN`, `RECEPTION`, `BILLING`           | Create bill (`discountPaise` in integer paise)             |
| `POST`   | `/api/bills/[id]/items`         | `ADMIN`, `RECEPTION`, `BILLING`           | Add line item & recalculate bill totals                    |
| `POST`   | `/api/bills/[id]/payments`      | `ADMIN`, `RECEPTION`, `BILLING`           | Record payment & update `paymentStatus`                    |
| `GET`    | `/api/discharge`                | `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING` | List completed discharges                                  |
| `POST`   | `/api/discharge`                | `ADMIN`, `RECEPTION`, `DOCTOR`            | Finalize discharge, release bed, enforce balance guard     |

---

## Authentication

### `POST /api/auth/login`

Authenticates a staff user, sets the `hims_session` cookie, and returns user info.

- **Body:**
  ```json
  {
    "email": "reception@hims.local",
    "password": "DemoPass@123"
  }
  ```
- **Responses:**
  - `200`: `{ "user": { "id": "...", "name": "...", "email": "...", "role": "RECEPTION" } }`
  - `400`: Invalid JSON or payload
  - `401`: `{ "error": "Invalid email or password" }` (also returned if account is inactive)

### `POST /api/auth/logout`

Clears the `hims_session` cookie (`maxAge: 0`).

- **Responses:** `200` `{ "ok": true }`

### `GET /api/auth/me`

Reads and verifies the `hims_session` cookie.

- **Responses:**
  - `200`: `{ "user": { "userId": "...", "email": "...", "name": "...", "role": "..." } }`
  - `401`: `{ "user": null }`

---

## Patients

### `GET /api/patients`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Query Params:** `q` (optional; case-insensitive match on `fullName`, `uhid`, or `phone`)
- **Responses:** `200` `{ "patients": [...] }`

### `POST /api/patients`

Creates a patient record inside a Prisma transaction and generates an atomic UHID (`UHID-YYYY-NNNNNN`).

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:**
  - `fullName` (`string`, 2–120 chars, required)
  - `gender` (`"MALE" | "FEMALE" | "OTHER"`, required)
  - `phone` (`string`, 7–20 chars, required)
  - `address` (`string`, 4–300 chars, required)
  - `emergencyContactName` (`string`, 2–120 chars, required)
  - `emergencyContactPhone` (`string`, 7–20 chars, required)
  - `dateOfBirth` (`string`, optional) or `age` (`int` 0–130, optional) — **at least one is required**
  - `email` (`string`, valid email, optional)
- **Responses:** `201` `{ "patient": { ... } }` · `400` validation/invalid date

### `GET /api/patients/[id]`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Responses:** `200` `{ "patient": { ... } }` · `404` `{ "error": "Patient not found" }`

### `PATCH /api/patients/[id]`

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** Partial patient fields (`fullName`, `dateOfBirth`, `age`, `gender`, `phone`, `email`, `address`, `emergencyContactName`, `emergencyContactPhone`)
- **Responses:** `200` `{ "patient": { ... } }` · `400` validation/invalid date · `404` `{ "error": "Patient not found" }`

### `DELETE /api/patients/[id]`

- **Roles:** `ADMIN`
- **Responses:**
  - `200`: `{ "deleted": true }`
  - `404`: `{ "error": "Patient not found" }`
  - `409`: `{ "error": "Cannot delete patient with linked clinical or billing records" }`

---

## Doctors

### `GET /api/doctors`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Query Params:** `q` (searches `name`, `department`, `speciality`, `availability`), `department` (exact case-insensitive match, ignored when `"ALL"`)
- **Responses:** `200` `{ "doctors": [...] }`

### `POST /api/doctors`

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** `name` (2–120), `department` (2–100), `speciality` (2–120), `availability` (3–200), `active` (`boolean`, default `true`)
- **Responses:** `201` `{ "doctor": { ... } }`

### `PATCH /api/doctors/[id]`

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** Partial fields (`name`, `department`, `speciality`, `availability`, `active`)
- **Responses:** `200` `{ "doctor": { ... } }` · `404` `{ "error": "Doctor not found" }`

---

## Appointments & Consultations

### `GET /api/appointments`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Responses:** `200` `{ "appointments": [...] }` (includes `patient` and `doctor`, ordered by `dateTime` ascending)

### `POST /api/appointments`

Books an appointment with status `BOOKED`. Rejects inactive/missing doctors, missing patients, and conflicting non-cancelled appointments for the same doctor and exact `dateTime`.

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** `patientId`, `doctorId`, `department` (2–100), `dateTime` (ISO/datetime string), `reason` (2–400)
- **Responses:** `201` `{ "appointment": { ... } }` · `400` invalid input · `404` patient/doctor missing · `409` slot conflict

### `PATCH /api/appointments/[id]/status`

Enforces valid state transitions:

- `BOOKED` → `CONFIRMED`, `CHECKED_IN`, `CANCELLED`
- `CONFIRMED` → `CHECKED_IN`, `CANCELLED`
- `CHECKED_IN` → `COMPLETED`, `CANCELLED`
- `COMPLETED` / `CANCELLED` → _(terminal states)_

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`
- **Body:** `{ "status": "BOOKED" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" }`
- **Responses:** `200` `{ "appointment": { ... } }` · `404` not found · `409` invalid status transition

### `GET /api/consultations`

- **Roles:** `ADMIN`, `DOCTOR`, `RECEPTION`, `BILLING`
- **Query Params:** `appointmentId` (optional filter)
- **Responses:** `200` `{ "consultations": [...] }`

### `POST /api/consultations`

Upserts consultation notes for an appointment and updates the appointment status to `COMPLETED` inside a transaction. Rejects `CANCELLED` appointments.

- **Roles:** `ADMIN`, `DOCTOR`
- **Body:** `appointmentId`, `symptoms` (2–1000), `diagnosis` (2–1000), `notes` (optional, max 2000), `advice` (optional, max 1000), `prescription` (2–2000)
- **Responses:** `201` `{ "consultation": { ... }, "appointment": { ... } }` · `404` appointment not found · `409` cancelled appointment

---

## Wards & Beds

### `GET /api/wards`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Responses:** `200` `{ "wards": [...] }` (includes sorted `beds`)

### `POST /api/wards`

- **Roles:** `ADMIN`
- **Body:** `name` (2–80, unique), `wardType` (2–60), `floor` (optional, max 40)
- **Responses:** `201` `{ "ward": { ... } }` · `409` `{ "error": "A ward with this name already exists" }`

### `GET /api/beds`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Query Params:** `status` (`AVAILABLE | OCCUPIED | CLEANING | MAINTENANCE | ALL`), `wardId`
- **Responses:** `200` `{ "beds": [...] }` (includes `ward` and active `admissions`)

### `POST /api/beds`

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** `wardId`, `bedNumber` (1–30, unique per ward), `bedType` (2–60), `status` (`"AVAILABLE" | "CLEANING" | "MAINTENANCE"`, default `"AVAILABLE"`)
- **Responses:** `201` `{ "bed": { ... } }` · `404` ward missing · `409` duplicate bed number in ward

### `PATCH /api/beds/[id]/status`

Prevents manually marking an occupied bed non-occupied (must go through discharge) and prevents marking a bed `OCCUPIED` outside an IPD admission.

- **Roles:** `ADMIN`, `RECEPTION`
- **Body:** `{ "status": "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE" }`
- **Responses:** `200` `{ "bed": { ... } }` · `404` bed not found · `409` occupancy state conflict

---

## IPD Admissions

### `GET /api/admissions`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Query Params:** `status` (`ADMITTED` or `DISCHARGED`)
- **Responses:** `200` `{ "admissions": [...] }`

### `POST /api/admissions`

Atomically verifies the patient has no active `ADMITTED` stay, claims the bed via `updateMany` where `status = "AVAILABLE"`, and creates the admission record.

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`
- **Body:** `patientId`, `doctorId`, `bedId`, `department` (2–100), `reason` (3–500), `admittedAt` (optional datetime string)
- **Responses:** `201` `{ "admission": { ... } }` · `404` patient/doctor/bed unavailable · `409` patient already admitted or bed no longer available

---

## Billing & Payments

All monetary fields are stored and computed server-side in integer **paise** (`100` paise = `₹1.00`). Tax defaults to `0` bps unless `BILL_TAX_BPS` is configured.

### `GET /api/bills`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Responses:** `200` `{ "bills": [...] }` (includes `patient`, `admission`, `items`, `payments`)

### `POST /api/bills`

- **Roles:** `ADMIN`, `RECEPTION`, `BILLING`
- **Body:** `patientId`, `admissionId` (optional, must belong to `patientId`), `discountPaise` (integer `>= 0`, default `0`)
- **Responses:** `201` `{ "bill": { ... } }` · `400` admission mismatch · `404` patient not found

### `POST /api/bills/[id]/items`

Adds a line item (`lineTotalPaise = quantity * unitPricePaise`) and recalculates subtotal, discount, tax, total, balance, and `paymentStatus`.

- **Roles:** `ADMIN`, `RECEPTION`, `BILLING`
- **Body:**
  - `category`: `"CONSULTATION" | "ROOM_BED" | "PROCEDURE" | "LAB" | "PHARMACY" | "OTHER"`
  - `description` (`string`, 2–200)
  - `quantity` (`int`, 1–1000)
  - `unitPricePaise` (`int`, `>= 1`)
- **Responses:** `201` `{ "bill": { ... } }` · `404` `{ "error": "Bill not found" }`

### `POST /api/bills/[id]/payments`

Records a payment and recalculates `paidPaise`, `balancePaise`, and `paymentStatus` (`UNPAID` / `PARTIALLY_PAID` / `PAID`).

- **Roles:** `ADMIN`, `RECEPTION`, `BILLING`
- **Body:** `amountPaise` (`int >= 1`), `mode` (`"CASH" | "UPI" | "CARD" | "BANK_TRANSFER"`), `reference` (optional, max 120)
- **Responses:**
  - `201`: `{ "bill": { ... } }`
  - `400`: Payment exceeds remaining `balancePaise`
  - `404`: `{ "error": "Bill not found" }`
  - `409`: Bill already has zero outstanding balance

---

## Discharge

### `GET /api/discharge`

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`
- **Responses:** `200` `{ "discharges": [...] }`

### `POST /api/discharge`

Atomically marks the admission `DISCHARGED`, releases the occupied bed to `AVAILABLE`, and creates a `Discharge` record. If any linked or open bills for the patient have `balancePaise > 0`, discharge is blocked (`409`) unless `adminOverride: true` is submitted by an `ADMIN` with `overrideReason` (at least 5 characters), which is recorded in `AuditLog`.

- **Roles:** `ADMIN`, `RECEPTION`, `DOCTOR`
- **Body:**
  - `admissionId` (`string`, required)
  - `dischargeAt` (`string`, optional datetime)
  - `diagnosis` (`string`, 2–1000)
  - `summary` (`string`, 4–2500)
  - `advice` (`string`, 2–1500)
  - `followUp` (`string`, optional, max 500)
  - `adminOverride` (`boolean`, optional, default `false`)
  - `overrideReason` (`string`, required `>= 5` chars when `adminOverride` is `true`, max 600)
- **Responses:** `201` `{ "discharge": { ... } }` · `400` validation error · `403` non-admin override attempt · `404` admission not found · `409` already discharged, unpaid balance, or concurrent state change
