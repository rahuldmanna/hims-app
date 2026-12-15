# Technical Assignment: Hospital Information Management System (HIMS)

**48-Hour Full-Stack Development Challenge**

| Detail                  | Specification                         |
| :---------------------- | :------------------------------------ |
| **Assignment Release**  | 15 December 2026                      |
| **Submission Deadline** | 17 December 2026, 6:00 PM IST         |
| **Time Limit**          | 48 hours from release                 |
| **Project Type**        | Responsive full-stack web application |

## Assignment Brief

Design and develop a working MVP of a Hospital Information Management System (HIMS) that supports the patient journey from appointment booking and registration through consultation, admission, bed allocation, billing, and discharge. The goal is to assess your ability to understand a real-world workflow, design a usable product, build reliable backend APIs and data models, and deploy an application that can be tested remotely.

> **Important:** This is a time-boxed 48-hour assignment. Prioritise a complete, connected core workflow over a large number of unfinished screens. Use realistic demo data only; do not use real patient information.

---

## 1. Objective and Expected Outcome

Build a responsive HIMS application with role-aware access and a connected database. A reviewer should be able to:

1. Log in
2. Create or find a patient
3. Book an appointment
4. Record a consultation
5. Admit a patient
6. Allocate a bed
7. Generate bill entries
8. Complete discharge

The core flow must persist data in the database and remain testable on the deployed URL.

---

## 2. Mandatory Modules and Functional Requirements

### A. Authentication and User Roles

- Login and logout with secure password handling; protect private routes and APIs.
- Provide at least **Admin** and **Reception** roles. Add **Doctor**, **Nurse**, **Billing**, and **Lab** roles if time permits.
- Show role-appropriate navigation or restrict actions on the backend. Do not rely only on hiding frontend buttons.

### B. Patient Registration and Patient Records

- Create, view, search, and update patient records.
- Capture Patient ID / UHID (auto-generated or unique), full name, age or date of birth, gender, phone, address, and emergency contact.
- Show patient profile with appointment, admission, billing, and discharge history.

### C. Appointment and OPD Management

- Book an appointment against a patient, doctor, department, date, and time slot.
- Track status: `Booked`, `Confirmed`, `Checked-in`, `Completed`, or `Cancelled`.
- Prevent obvious duplicate booking for the same doctor and time slot.

### D. Doctor and Consultation

- Create and manage doctor profiles with department/speciality and availability.
- Doctor can view assigned appointments and open a patient consultation.
- Save visit notes, symptoms/diagnosis, advice, and prescription items. Use demo data only.

### E. IPD Admission and Bed Management

- Admit a patient with admission date/time, attending doctor, department, and reason for admission.
- Maintain wards/rooms/beds with bed number and status: `Available`, `Occupied`, `Cleaning`, or `Maintenance`.
- Allocate an available bed to an admitted patient; prevent assigning an occupied bed.
- Show current inpatients and admission status.

### F. Billing and Payments

- Create an itemised bill with consultation, room/bed, procedure, lab, pharmacy, or other charge lines.
- Calculate subtotal, discount (if supported), tax (if applicable), and grand total accurately.
- Record payment amount, payment mode, and payment status: `Unpaid`, `Partially Paid`, or `Paid`.
- Display outstanding balance. Use configurable sample rates; no real payment gateway is required.

### G. Discharge Process

- Initiate discharge for an admitted patient and capture discharge date/time, diagnosis, summary, advice, and follow-up.
- Show the final bill and outstanding balance before discharge.
- **Enforce rule:** Discharge cannot be finalised while the bill has an outstanding balance, unless an authorised Admin override is implemented and audited.
- On successful discharge, update the admission status and release the bed to `Available`.

### H. Dashboard and Reports

- Show useful summary cards: total patients, today's appointments, occupied/available beds, active admissions, and pending dues.
- Provide at least one useful list/report with search or status filtering.

---

## 3. End-to-End Workflow to Demonstrate

The reviewer must be able to complete this connected scenario using the deployed application:

| Step  | Action               | Expected Result                                                                                                                       |
| :---- | :------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **1** | **Register patient** | Create a patient and confirm a unique UHID/patient ID is generated.                                                                   |
| **2** | **Book appointment** | Book the patient with a doctor and verify it appears in the appointment list.                                                         |
| **3** | **Consultation**     | Open the appointment, add diagnosis/notes, and mark the visit completed.                                                              |
| **4** | **Admit patient**    | Create an IPD admission for the patient and select an available bed.                                                                  |
| **5** | **Bed allocation**   | Verify the bed changes to `Occupied` and cannot be allocated to another patient.                                                      |
| **6** | **Add bill items**   | Add room/bed and at least one other charge; verify totals and balance.                                                                |
| **7** | **Discharge**        | Attempt discharge with pending dues (should be blocked or require documented Admin override); settle the bill and complete discharge. |
| **8** | **Release bed**      | Verify the patient is marked `Discharged` and the bed becomes `Available`.                                                            |

---

## 4. Technical Stack and Deployment

You may choose any suitable technology. Examples (not restrictions):

- **Frontend:** React, Next.js, Vue, Angular, or another modern framework; responsive CSS, Tailwind, or component library.
- **Backend:** Node.js + Express.js / NestJS, Next.js API routes, or another backend framework.
- **Database:** MongoDB, PostgreSQL, MySQL, Supabase, Firebase, or another persistent database.
- **Language:** JavaScript or TypeScript (TypeScript is encouraged but not mandatory).
- **Deployment:** Vercel, Render, Railway, Fly.io, Netlify, VPS, or any accessible hosting platform. Docker is optional but encouraged.
- **Source Control:** GitHub or an equivalent Git repository. Keep secrets in environment variables; never commit credentials.

> **Deployment Requirement:** Provide a working public frontend URL and a reachable backend/API URL where applicable. If the app requires authentication, provide reviewer credentials. A local-only submission will lose deployment marks.

---

## 5. Minimum Data Model Guidance

Your schema may differ, but the system should represent these entities and their relationships:

| Entity              | Suggested Key Fields / Relationships                                           |
| :------------------ | :----------------------------------------------------------------------------- |
| **User**            | `name`, `email`, `passwordHash`, `role`, `active`                              |
| **Patient**         | `UHID`, `demographics`, `contact details`, `createdAt`                         |
| **Doctor**          | `name`, `department`, `speciality`, `availability`                             |
| **Appointment**     | `patientId`, `doctorId`, `dateTime`, `status`, `reason`                        |
| **Consultation**    | `appointmentId`, `patientId`, `doctorId`, `diagnosis`, `notes`, `prescription` |
| **Ward / Bed**      | `wardName`, `bedNumber`, `type`, `status`                                      |
| **Admission**       | `patientId`, `doctorId`, `bedId`, `admissionAt`, `status`                      |
| **Bill / BillItem** | `patientId`, `admissionId`, `items`, `totals`, `paymentStatus`, `balance`      |
| **Payment**         | `billId`, `amount`, `mode`, `paidAt`, `reference`                              |
| **Discharge**       | `admissionId`, `dischargeAt`, `summary`, `advice`, `finalStatus`               |

---

## 6. UI/UX Expectations

- Professional hospital-software interface with clear navigation and consistent visual hierarchy.
- Responsive layout for desktop, tablet, and mobile.
- Useful empty states, loading indicators, validation messages, and success/error feedback.
- Tables or lists should support search, status badges, and clear action buttons where relevant.
- Use accessible labels, readable contrast, and confirmation before destructive or final actions.

---

## 7. Security, Reliability, and Code Quality

- Hash passwords; validate inputs on both client and server; return appropriate HTTP status codes.
- Protect private APIs with authentication and role/permission checks.
- Use environment variables for secrets and provide an `.env.example` with placeholder names only.
- Handle errors consistently; do not expose stack traces, passwords, tokens, or database credentials.
- Use sensible database relationships/references and prevent invalid states such as duplicate bed allocation.
- Add basic `README` setup instructions and document any assumptions or incomplete features.

---

## 8. Deliverables and Submission Format

Submit all items below before the deadline. Missing access details may prevent evaluation.

| Deliverable              | What to Submit                                                                                                                 |
| :----------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| **1. Source code**       | GitHub repository URL. Include frontend/backend source, database schema or migrations, and meaningful commit history.          |
| **2. Live application**  | Deployed frontend URL and backend/API URL (if separate). Ensure links are publicly reachable.                                  |
| **3. Reviewer login**    | Demo credentials for each implemented role. Use test accounts and non-sensitive demo data.                                     |
| **4. README**            | Project overview, chosen stack, local setup, environment variables, deployment steps, test credentials, and known limitations. |
| **5. Database setup**    | Seed script or demo data instructions. Do not share production credentials or real patient records.                            |
| **6. Short walkthrough** | A 3–5 minute screen recording or a concise set of screenshots showing the required end-to-end workflow.                        |
| **7. API documentation** | Postman collection, Swagger/OpenAPI link, or a clear list of key API endpoints.                                                |

- **Submission Email / Message Subject:** `HIMS 48-Hour Assignment Submission - [Candidate Full Name]`
- **Include:** Full name, contact number, GitHub URL, live frontend URL, backend/API URL, demo credentials, and walkthrough link. Submit to the recruiter / hiring contact who shared this assignment. Do not send passwords for personal accounts.

---

## 9. Evaluation Criteria

| Evaluation Area                                                                                | Weight  |
| :--------------------------------------------------------------------------------------------- | :------ |
| Core workflow completeness (`appointment → consultation → admission → bed → bill → discharge`) | **30%** |
| Backend, database design, and data integrity                                                   | **20%** |
| Frontend usability, responsive design, and validation                                          | **15%** |
| Authentication, role access, and security basics                                               | **10%** |
| Deployment, configuration, and working demo                                                    | **10%** |
| Code structure, readability, and maintainability                                               | **10%** |
| README, API documentation, and walkthrough                                                     | **5%**  |

---

## 10. Suggested 48-Hour Work Plan

- **Hours 0–4:** Understand requirements, define workflow, sketch screens, and database schema.
- **Hours 4–12:** Set up repository, authentication, database, patient, and doctor modules.
- **Hours 12–24:** Build appointment, consultation, admission, and bed allocation.
- **Hours 24–34:** Build billing, payment tracking, and discharge rules.
- **Hours 34–42:** Dashboard, validation, role checks, testing, and bug fixes.
- **Hours 42–48:** Deploy, seed demo data, write `README`, record walkthrough, and submit.

---

## 11. Scope and Fairness Notes

- This is an MVP challenge, not a request to build a complete production hospital product in two days.
- A polished, working end-to-end flow is more valuable than many static screens.
- You may use open-source libraries, UI kits, and AI coding assistants. Be prepared to explain the code, architecture, and decisions during the review/interview.
- Clearly disclose third-party services, templates, or generated code that materially contributed to the submission.
- Do not use real patient data. This assignment is for evaluation only and must not be used to make clinical decisions.

_CodeShape Software Solutions Pvt. Ltd. | HIMS Product Engineering | Candidate Technical Evaluation_

```[cite: 7, 8, 9, 10, 11, 12]

```
