# FORMAL TENDER SUBMISSION — TECHNICAL & FUNCTIONAL PROPOSAL

**Solution Name:** Batho Pele InfraTrack (v1.0 Production Architecture)  
**Tender / Bid Reference Number:** RFQ/SED/ICT/2026/048  
**Submitted To (Organ of State):** Sedibeng District Municipality — Infrastructure & Finance Directorate  
**Bidder / Legal Entity Name:** Radebe GovTech Solutions (Pty) Ltd  
**Founder & Principal Architect:** Siphosethu Radebe  
**National Treasury CSD Number:** MAAA0948271  
**SARS Tax Compliance Pin:** 9482-7310-56 (Tax Compliant — Good Standing)  
**B-BBEE Status Level:** Level 1 Contributor (100% Black-Owned EME Sworn Affidavit)  
**Contact Details:** siphosethu@radebegovtech.co.za | +27 72 555 0148  
**Submission Date:** 10 December 2026 (Valid for 90 Days)

---

## 1.0 Executive Summary — What Batho Pele InfraTrack Is About

**Batho Pele InfraTrack** is a South African-built municipal infrastructure verification, anti-fraud, and payment-governance software platform designed for Local Municipalities, District Municipalities, Metropolitan Municipalities, Provincial Departments of Public Works & Infrastructure, and State-Owned Entities (SOEs).

Its mission is straightforward: **ensure that every Rand of public maintenance funding pays only for genuine, physically verified infrastructure repairs — never for ghost claims, recycled invoices, or substandard workmanship.**

Architected from day one around the South African **Batho Pele ("People First")** principles, the **Municipal Finance Management Act (MFMA, Act 56 of 2003)**, the **Protection of Personal Information Act (POPIA, Act 4 of 2013)**, and **Auditor-General of South Africa (AGSA)** clean-audit standards, Batho Pele InfraTrack connects citizens, contractors, engineers, and municipal finance offices in one transparent, tamper-proof digital workflow.

> **Core Principle:** *No Verified Proof-of-Work. No Payment.*

---

## 2.0 Problem Statement — Why This System Is Urgently Needed

South African municipalities and infrastructure agencies spend billions of Rands every year maintaining potholes, water mains, sanitation networks, and streetlights. Despite these budgets, communities experience deteriorating infrastructure while AGSA repeatedly flags irregular, fruitless, and wasteful expenditure due to five systemic weaknesses:

1. **Ghost Claims:** Contractors submit invoices for repairs never carried out, or carried out at unrelated sites, because finance offices have no automated GPS verification.
2. **Recycled & Manipulated Photos:** Dishonest contractors crop, resize, or re-save photos from old jobs and submit them across multiple invoices and wards to bypass basic duplicate checks.
3. **Weak Segregation of Duties:** Paper job cards and informal email approvals expose municipalities to MFMA Section 65 audit findings where one person can both approve work and release payment.
4. **No Citizen Verification Loop:** Residents log faults with no visibility and have no mechanism to confirm whether a contractor actually completed the repair on the ground.
5. **Fragmented Audit Trails:** When AGSA auditors request proof of value for money, municipalities struggle to match EFT payments to verified site evidence, CSD tax checks, and officer approvals.

---

## 3.0 What Batho Pele InfraTrack Does (Full Functional Specification)

Batho Pele InfraTrack manages the complete lifecycle of municipal infrastructure maintenance from citizen fault intake to clean ERP payment release:

### 3.1 Multi-Channel Zero-Data Citizen Reporting & Verification
- **Toll-Free USSD (`*134*22846#`):** Works on any basic feature phone with zero airtime or mobile data so rural and township residents can report faults, receive a case number, and confirm repairs.
- **WhatsApp Bot & Web Citizen Portal:** Enables smartphone users to report potholes, burst pipes, sewer overflows, or streetlight faults with GPS location, photo attachment, and POPIA consent.
- **Citizen Crowd-QA Loop:** After a contractor submits completion evidence, residents can confirm whether the repair was genuinely completed — providing independent community oversight.

### 3.2 Smart Tax-Compliant Contractor Dispatch
- **National Treasury CSD Compliance Gate:** Checks contractor tax compliance and restricted-supplier status before dispatch and payment.
- **Geo-Routing Auto-Dispatcher:** Automatically assigns the nearest active, non-suspended, tax-compliant specialist contractor based on ward location and fault discipline, removing bias and speeding up response times.

### 3.3 Secured Contractor Field Application
- **6-Digit Foreman Field PIN & Crew Ownership Lock:** Foremen authenticate securely and can only submit evidence for work orders explicitly assigned to their contractor profile.
- **Live On-Site Capture:** Captures real-time Before and After photographs, GPS coordinates, and work timestamps while rejecting old gallery uploads.

### 3.4 Six-Layer Automated AI & Forensic Proof-of-Work Verification Engine
Every contractor submission is automatically evaluated and scored out of 100 in real time:

1. **20-Metre GPS Geofence (Haversine Telemetry):** Confirms the contractor crew was physically within 20 metres of the logged municipal fault site.
2. **64-Bit Perceptual Hash (pHash) Duplicate Radar:** Detects recycled photos from prior claims *even when cropped, resized, or re-saved* to disguise the standard file hash.
3. **Before vs. After Visual & Google Gemini Vision AI Civil Inspection:** Flags identical "Before ≈ After" submissions where no repair occurred and inspects outdoor civil workmanship (compacted asphalt, dry clamped pipes, working luminaires).
4. **EXIF, Photoshop & Magic-Byte Tamper Guard:** Detects image-editing/AI software metadata, blocks gallery uploads, and rejects disguised non-image or SVG script files.
5. **Minimum Repair Duration Guard:** Flags impossible "rush jobs" where Before and After timestamps are seconds apart.
6. **Automatic Quarantine & Auditable Appeals:** High-risk claims are frozen in red so finance cannot accidentally pay them, while legitimate edge cases follow a structured, logged appeal process.

### 3.5 Two-Stage MFMA Sign-Off, 10% Retention & ERP Integration
- **MFMA Section 65 Segregation of Duties:** Municipal Engineers can only grant *Technical Sign-Off*; only the CFO / Finance Authority can execute *Financial Approval*.
- **10% Defect Liability Retention Hold:** Automatically withholds 10% of approved contract amounts during the warranty period to guarantee durable workmanship.
- **Municipal ERP EFT Batch Export:** Exports clean, CSV-formula-safe payment batches compatible with **SAP, Sebata, and Munsoft**, plus cryptographically verifiable MFMA Payment Certificates.
- **AGSA SHA-256 Hash-Chained Audit Ledger:** Every system action is cryptographically chained so any attempt to alter historical records is detected immediately.

---

## 4.0 Benefits to the Municipality, Department & Citizens

| Benefit Area | Measurable Public Sector Impact |
| :--- | :--- |
| **1. Direct Financial Savings** | Stops ghost repairs, duplicate claims, and recycled invoices *before* EFT release. Blocking just 4–6 fraudulent maintenance claims typically recovers the entire cost of a 90-day pilot. |
| **2. Clean Audit Outcomes (AGSA)** | Links every Rand paid to GPS coordinates, Before/After evidence, AI verification score, CSD tax status, Engineer sign-off, CFO release, and a tamper-proof hash-chained ledger. |
| **3. Durable Infrastructure Quality** | Automated visual inspection, citizen Crowd-QA confirmation, and 10% defect retention force contractors to perform proper lasting repairs rather than temporary patches. |
| **4. Inclusive Batho Pele Service Delivery** | Free USSD (`*134*22846#`), WhatsApp, and Web access ensure every resident — regardless of income or smartphone access — can report faults and track resolution. |
| **5. Faster Engineering & Finance Operations** | Replaces paper job cards and unnecessary site visits with an intuitive, clutter-free dashboard separating *Blocked Fake Claims*, *Needs Review*, and *Approved to Pay*. |
| **6. Transparent Supply Chain Governance** | Prevents awards to tax-noncompliant or suspended vendors and creates an objective, data-driven performance scorecard for every panel contractor. |

---

## 5.0 Alignment with the Eight Batho Pele Principles

1. **Consultation:** Citizens report ward priorities and confirm completed repairs via Crowd-QA.
2. **Service Standards:** Enforces measurable response windows, geofence accuracy, and repair durability.
3. **Access:** Zero-data toll-free USSD (`*134*22846#`), WhatsApp, and Web ensure universal citizen access.
4. **Courtesy:** Automated status updates and transparent case references replace ignored complaints.
5. **Information:** Public payment certificate verification and ward-level reporting ensure open governance.
6. **Openness & Transparency:** Cryptographic AGSA audit trails prove exactly how public funds were spent.
7. **Redress:** Disputed or poor-quality repairs trigger automatic quarantine and 10% retention holds.
8. **Value for Money:** Eliminates irregular expenditure so budgets deliver maximum physical infrastructure.

---

## 6.0 Technical Architecture, Cyber Security & POPIA Compliance

- **Architecture:** Lightweight React + Vite frontend with Node.js / Express REST + live Server-Sent Events (SSE) backend, modular integration drivers (CSD, WhatsApp Cloud API, SA USSD/SMS Gateway, Gemini Vision AI, S3/R2 Storage, SAP/Sebata/Munsoft ERP export), scalable to enterprise PostgreSQL hosted in **South African cloud regions (AWS Cape Town / Azure South Africa North)** for strict POPIA data residency.
- **Authentication & Access Control:** Salted `scrypt` password hashing, HS256 JWT tokens with instant `jti` logout revocation, optional 6-digit CFO Two-Factor Authentication (MFA), Production Lockout Mode, and Crew Ownership Locks.
- **OWASP Cyber Defence:** Strict Content-Security-Policy (CSP), HSTS, explicit CORS allowlists, sliding-window IP rate-limiting (HTTP 429 brute-force protection), HMAC-SHA256 webhook signature verification, CSV Formula Injection defence, and binary magic-byte upload validation.
- **POPIA Compliance:** Explicit citizen consent capture, POPIA Section 24 PII erasure workflow, and AES-256-GCM authenticated encrypted database backups.
- **Verified Assurance:** 16/16 automated forensic, RBAC, cryptographic ledger, and security unit tests passing; 0 known production dependency vulnerabilities.

---

## 7.0 Implementation Plan, Training & SLA Support

- **Phase 1 — Setup & Discovery (Days 1–14):** SA cloud setup, municipal branding, ward/budget import, contractor onboarding, Engineer/CFO RBAC setup, and ERP EFT template mapping.
- **Phase 2 — Controlled Ward Pilot (Days 15–45):** Live operation in 3–5 priority wards, contractor foreman onboarding, USSD/WhatsApp intake launch, and weekly CFO anti-fraud ROI reports.
- **Phase 3 — Full Rollout & Skills Transfer (Days 46–90):** Municipality-wide deployment, hands-on training for Technical Services, Finance, SCM, Ward Councillors, Contractors, and municipal IT administrators.
- **Phase 4 — SLA Support & Audit Readiness (Ongoing 12–36 Months):** 99.5%+ availability SLA, automated encrypted daily backups, security patching, helpdesk support, and AGSA audit support.

---

## 8.0 Indicative Pricing Schedule (ZAR, Excl. VAT)

| Deployment Option | Once-Off Setup & ERP Mapping | Annual SaaS License & SLA | 36-Month Contract Value |
| :--- | :--- | :--- | :--- |
| **Option A: 90-Day Paid Pilot (RFQ Entry — 3–5 Wards)** | R 195,000 – R 295,000 | Included (90 Days) | **R 195,000 – R 295,000** |
| **Option B: Local Municipality** | R 350,000 – R 750,000 | R 600,000 – R 1,200,000 / yr | **R 2,150,000 – R 4,350,000** |
| **Option C: District Municipality / Secondary City** | R 750,000 – R 1,500,000 | R 1,200,000 – R 2,400,000 / yr | **R 4,350,000 – R 8,700,000** |
| **Option D: Metro / Provincial Department / SOE** | R 1,500,000 – R 3,500,000 | R 2,500,000 – R 6,000,000 / yr | **R 9,000,000 – R 21,500,000+** |

### Returnable Documents Checklist to Attach
- Official Bid Forms: **MBD 1 / SBD 1**, **MBD 4 / SBD 4**, **MBD 6.1 / SBD 6.1**, **MBD 8**, **MBD 9**
- CIPC Registration Certificate (COR14.3) & Certified Director IDs
- National Treasury **CSD Full Registration Report** (Compliant)
- Valid **SARS Tax Compliance Pin** & **B-BBEE Certificate / EME Sworn Affidavit**
- Proof of Municipal Rates & Taxes / Lease Agreement (≤ 3 months old)

---

## 9.0 Bidder Declaration & Authorised Sign-Off

I hereby certify that the specifications, functionalities, security controls, and commitments set out in this Technical Proposal accurately represent **Batho Pele InfraTrack**, and confirm that a live working demonstration of the complete system is available immediately to the Bid Evaluation Committee upon request.

**Signed:** ___________________________  
**Name:** Siphosethu Radebe  
**Title:** Founder & Principal Architect — Batho Pele InfraTrack  
**Legal Entity:** Radebe GovTech Solutions (Pty) Ltd (CSD: MAAA0948271)  
**Date:** 10 December 2026
