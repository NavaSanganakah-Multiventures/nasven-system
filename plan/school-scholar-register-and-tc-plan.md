# Nasven School ERP: Scholar Register & Transfer Certificate (TC) Engine Plan

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Designation:** In-House School Management ERP Engine  
**Standard Compliance:** CBSE, State Boards (MP Board / UP Board), UDISE+ Standard

---

## 1. Executive Summary & Vision
While standard Learning Management Systems (LMS) focus only on digital courses and quizzes, Indian Schools and Gurukuls require strict statutory administrative record-keeping governed by state and central education departments.

This plan details the architecture and implementation of the **Scholar Register (छात्र दाखिल-खारिज पंजी)** and **Transfer Certificate (स्थानांतरण प्रमाण पत्र / TC)** system integrated seamlessly into the existing multi-tenant `nasven-backend` infrastructure.

---

## 2. Core Pillars

### Pillar A: Scholar Register / General Register (SR / GR Master)
The permanent, legally binding student registry maintained by every school from admission to graduation:
1. **Permanent Scholar Number (SR / GR No.):** Sequential identifier within each school (`SR-2026-0001`).
2. **National & State IDs:**
   - **UDISE+ PEN:** Permanent Education Number (11-digit national ID).
   - **Samagra ID / State ID:** 9-digit student ID and 8-digit family ID.
   - **Aadhaar Number:** 12-digit UIDAI identifier.
3. **Student Legal Identification:**
   - Date of Birth in figures (`2010-08-15`) and words (`Fifteen August Two Thousand Ten`).
   - Place of Birth (Village/Town, District, State).
   - Social Category (`GENERAL`, `OBC`, `SC`, `ST`, `EWS`), Religion, Mother Tongue.
   - Father's & Mother's Name, Occupation, Annual Income, Education Level.
4. **Academic Tracking:**
   - Class Admitted, Admission Date, Current Class, Current Batch.
   - Previous School Name, Previous TC Number and Date.
   - Current Status: `STUDYING`, `TC_ISSUED`, `STRUCK_OFF`, `ALUMNI`.

### Pillar B: Transfer Certificate (TC) Issuance & Digital Verification
When a student leaves the institution, schools must issue a formal Transfer Certificate:
1. **Statutory Fields:**
   - Sequential TC Number and Book Number.
   - Reason for Leaving (Higher Education, Parent Relocation, etc.).
   - Last Exam Passed/Failed, Total Working Days vs Present Days.
   - Conduct & Character Rating (`Good`, `Exemplary`, `Satisfactory`).
2. **Financial Dues Verification:**
   - Strict `is_dues_cleared` check ensuring all tuition, transport, and library fees are cleared before issuance.
3. **Cryptographic Anti-Fraud Verification:**
   - Each issued TC generates a SHA-256 `verification_hash`.
   - QR code printable on TC certificate allows instant verification at `https://api.nasven.com/api/v1/lms/school/tc/verify/:tc_number` without requiring authentication.
4. **Automatic Status Transition:**
   - Issuing a TC automatically transitions the Scholar's status to `TC_ISSUED` and deactivates active batch enrollment.

### Pillar C: Institutional Certificates Suite
1. **Character Certificate (चरित्र प्रमाण पत्र):** Validates moral conduct for college admissions.
2. **Bonafide / Study Certificate (अध्ययनरत प्रमाण पत्र):** For scholarships, passport verification, and concessions.
3. **Fee Structure Certificate:** For parent income tax deductions and employer reimbursements.

---

## 3. Database Schema Blueprint (`0012_school_scholar_register_and_tc.sql`)
- Table `lms_scholar_register`: Permanent student registry with composite indexes on `(org_id, scholar_number)` and `(org_id, status)`.
- Table `lms_transfer_certificates`: Statutory TC records with composite indexes on `(org_id, tc_number)` and foreign key to `scholar_id` (`ON DELETE RESTRICT`).
- Table `lms_student_certificates`: Character & Bonafide certificates with `verification_hash`.

---

## 4. API Specification
- `POST /api/v1/lms/school/scholars` — Register student in Scholar Register (Admission)
- `GET /api/v1/lms/school/scholars` — Search & list scholar records (Filter by Class, SR No, Status)
- `GET /api/v1/lms/school/scholars/:scholar_id` — Complete student administrative dossier
- `PUT /api/v1/lms/school/scholars/:scholar_id` — Update scholar details
- `POST /api/v1/lms/school/tc` — Issue Transfer Certificate
- `GET /api/v1/lms/school/tc/:tc_id` — Fetch TC details
- `GET /api/v1/lms/school/tc/verify/:tc_number` — Public QR Verification
- `POST /api/v1/lms/school/certificates` — Issue Bonafide / Character certificate
- `GET /api/v1/lms/school/certificates` — List student certificates

---

## 5. Modularity & Zero-Env Compliance
- No single file exceeds 250 lines (Rule 12).
- Zero database envs (Rule 2).
- In-Built VPS PostgreSQL on `127.0.0.1:5432`.
- Real-time API documentation in `/docs/lms.md` (Rule 13).
