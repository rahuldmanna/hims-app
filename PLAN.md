# HIMS 48-Hour MVP Plan

## Target Workflow (End-to-End)

1. Register patient (auto-generated unique UHID)
2. Book appointment (doctor, department, date/time slot; block duplicate slot bookings)
3. Record consultation (diagnosis, notes, prescription; mark completed)
4. Admit patient (IPD admission with attending doctor, department, reason)
5. Allocate available bed (atomic transaction; prevent assigning occupied beds)
6. Add bill items & record payments (server-side totals in paise; track balance & status)
7. Discharge patient (block if balance > 0 unless audited Admin override)
8. Release bed (mark admission Discharged and set bed Available in one transaction)

## Scope Boundaries

- **In scope:** Auth & roles (Admin, Reception, Doctor, Billing), Patient, Doctor, Appointment, Consultation, Ward/Bed, Admission, Billing/Payment, Discharge, Dashboard summary cards + 1 searchable/filterable list, seed script, README, API docs, short walkthrough.
- **Out of scope (time-boxed):** Lab, Nurse, Pharmacy modules, real payment gateway, heavy analytics.

## Build Cadence

- **Day 1 (Dec 15):** Schema, auth/roles, patients, doctors, appointments, consultation, seed, and initial deploy to Vercel + Postgres.
- **Day 2 (Dec 16):** Wards/beds, admission, atomic bed allocation, billing/payments, discharge guard/override, patient history, dashboard, validation, and full 8-step walkthrough test.
- **Day 3 (Dec 17 morning):** Full seed data, responsive/loading polish, README, API docs, walkthrough video, and email submission before 6:00 PM IST.
