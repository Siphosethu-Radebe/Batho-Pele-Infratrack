# Batho Pele InfraTrack — Executive Government Pitch & Pilot Proposal

**Created & Presented By:** Siphosethu Radebe — Founder & Principal Architect  
**Category:** AI-Verified Municipal Infrastructure & MFMA Payment Protection Platform  
**Target Clients:** South African Local & District Municipalities, Metros, Provincial Departments, and State-Owned Entities (SOEs)

---

## 1. Executive Summary

South African municipalities lose tens of millions of Rands every year to **ghost repairs, recycled contractor photos, rushed patch jobs, and unverified maintenance invoices** — driving qualified Auditor-General (AGSA) audit outcomes and frustrated communities.

**Batho Pele InfraTrack** stops irregular expenditure *before* the EFT leaves the municipal bank account. Every contractor repair claim is forensically verified in real time using GPS geofencing, 64-bit perceptual image hashing, Before/After visual & AI civil inspection, and two-stage MFMA Section 65 sign-off.

> **Core Rule:** *No Verified Proof-of-Work. No Payment.*

---

## 2. How It Works (4 Simple Steps)

1. **Report & Log (Zero-Data Batho Pele Access):** Citizens log potholes, burst pipes, or streetlight outages via the Web Portal, WhatsApp, or toll-free USSD (`*134*22846#` — works on any basic phone with zero airtime).
2. **Smart Tax-Compliant Dispatch:** The platform assigns the nearest specialist contractor who is active, not suspended, and tax-compliant on the **National Treasury Central Supplier Database (CSD)**.
3. **Forensic Field Proof-of-Work:** The contractor foreman authenticates via a 6-digit Field PIN and submits live Before & After evidence. The system automatically runs 6 anti-fraud checks and scores the claim out of 100.
4. **2-Stage MFMA Sign-Off & ERP Payout:** The Municipal Engineer grants technical approval, the CFO authorizes financial release (holding a 10% defect liability retention), and a signed payment batch exports cleanly to **SAP, Sebata, or Munsoft**.

---

## 3. Six Automated Anti-Fraud Defences

| # | Control | What Fraud It Stops |
| :- | :--- | :--- |
| 1 | **20m GPS Geofence (Haversine)** | Stops contractors invoicing for sites they never visited ("ghost claims"). |
| 2 | **64-Bit Perceptual Hash (pHash) Radar** | Catches recycled photos from earlier jobs even if cropped, resized, or re-saved. |
| 3 | **Before vs. After Pixel & Gemini Vision AI** | Flags identical scenes where no physical repair occurred and inspects outdoor civil workmanship. |
| 4 | **EXIF, Photoshop & Gallery Upload Blocker** | Blocks manipulated images, AI-generated fakes, gallery uploads, and disguised malicious files. |
| 5 | **Minimum Repair Duration Guard** | Flags impossible rush completions where Before and After photos are seconds apart. |
| 6 | **10% Defect Liability Retention Hold** | Protects the municipality financially if a shoddy repair fails shortly after sign-off. |

---

## 4. Built for South African Legislation & Cyber Security

### Governance & Clean-Audit Alignment
- **MFMA Section 65 Segregation of Duties:** Strict separation between Technical Sign-Off (Engineer) and Financial Release (CFO).
- **AGSA Hash-Chained Audit Ledger:** Every approval, rejection, and override is SHA-256 hash-chained so tampering is immediately detectable.
- **Public Payment Certificate Verifier:** Cryptographic verification of issued MFMA payment certificates.
- **Citizen Crowd-QA:** Residents can confirm whether a marked-complete repair was genuinely fixed.

### Enterprise Cyber Security & POPIA
- **Authentication:** Salted `scrypt` password hashing, HS256 JWT with instant logout revocation, optional CFO 2FA, and crew-locked Foreman PINs.
- **OWASP Protections:** Strict Content-Security-Policy (CSP), HSTS, explicit CORS allowlists, sliding-window IP rate-limiting, HMAC-SHA256 webhook verification, CSV Formula Injection protection, and binary magic-byte upload checks.
- **POPIA Compliance:** Explicit resident consent capture, Section 24 PII erasure workflow, and AES-256-GCM encrypted database backups.
- **Verified Quality:** 16/16 automated forensic & security unit tests passing; 0 production dependency vulnerabilities.

---

## 5. 60-Second Live Executive Demo Script

1. **Open the Dashboard (`http://localhost:4000`):** Point to the 3 top cards (*Blocked Fake Claims*, *Approved to Pay*, *Needs Your Review*). *"In two seconds, your CFO sees exactly how much irregular expenditure was stopped today."*
2. **Click `Inspect` on a Blocked Claim:** Show the Before/After wipe view and exact forensic flags. *"Normally this R48,500 invoice gets paid. InfraTrack automatically quarantined it."*
3. **Open the `☰` Menu → `Payments` & `Admin, Security & ERP`:** Show 2-stage MFMA approval, 10% retention hold, SAP/Sebata/Munsoft export, and the AGSA hash-chained audit ledger.
4. **Open `☰` → `Citizen Portal`:** Demonstrate toll-free USSD (`*134*22846#`) reporting and citizen verification.

---

## 6. Commercial Pricing & 90-Day Paid Pilot (ZAR)

| Deployment Tier | Once-Off Setup & ERP Integration | Annual SaaS & Support SLA | 36-Month Contract Value |
| :--- | :--- | :--- | :--- |
| **90-Day Paid Pilot (Recommended Entry)** *(3–5 Wards, full anti-fraud engine & executive audit report)* | R 195,000 – R 295,000 | Included for 90 days | **R 195,000 – R 295,000** |
| **Local Municipality** | R 350,000 – R 750,000 | R 600,000 – R 1,200,000 / yr | **R 2.15M – R 4.35M** |
| **District Municipality / Secondary City** | R 750,000 – R 1,500,000 | R 1,200,000 – R 2,400,000 / yr | **R 4.35M – R 8.70M** |
| **Metro / Provincial Dept / SOE** | R 1,500,000 – R 3,500,000 | R 2,500,000 – R 6,000,000 / yr | **R 9.0M – R 21.5M+** |

### ROI Summary
- **Payback Period:** Blocking just **4 to 6 fraudulent contractor claims** pays for the entire 90-day pilot.
- **Go-Live Timeline:** **14 days** from pilot approval to live ward onboarding.
- **Data Residency:** Hosted in South Africa (AWS Cape Town / Azure South Africa North) for full POPIA compliance.

---

## 7. Contact & Next Steps

- **Presenter:** Siphosethu Radebe — Founder & Creator, Batho Pele InfraTrack
- **Email / Phone:** `siphosethu@radebegovtech.co.za` | `+27 72 555 0148`
- **Company / CSD Number:** Radebe GovTech Solutions (Pty) Ltd | `MAAA0948271`
- **Prepared For:** Sedibeng District Municipality (`RFQ/SED/ICT/2026/048`)
- **Proposed Next Step:** Approve a 90-day Pilot across 3–5 priority wards and schedule a 30-minute onboarding workshop with Technical Services and Finance.
