<p align="center">
  <img src="./public/logo.svg" alt="Batho Pele InfraTrack — South African Infrastructure Mark" width="120" />
</p>

# Batho Pele InfraTrack — South African External Contractor Verification & SLA Enforcement

A lightweight, offline-first **Proof-of-Work, Resident Crowd-QA & MFMA Invoice Gatekeeping** platform designed specifically for **South African District & Local Municipalities** and **SOE subcontractors** (SANRAL, Eskom, Rand Water).

Instead of competing with 24-month enterprise municipal ERPs (SAP, Sebata Collaborator, mSCOA), **Batho Pele InfraTrack** plugs directly alongside them to close the accountability gap between fault reporting, field repairs, and contractor EFT payouts.

---

## Core Modules & Capabilities

### 1. Anti-Fraud "Proof of Work" Engine (`server/verification.js`)
- **In-App Live Camera Only**: Phone gallery uploads are strictly disabled (`getUserMedia` live viewfinder with burned-in GPS/timestamp HUD).
- **Strict 20-Meter GPS Geofence**: Contractors cannot mark a pothole, water leak, or streetlight fixed unless Haversine GPS distance is `≤ 20m` from the fault pin.
- **Minimum Repair Time Window**: Enforces category-specific minimum elapsed repair durations (`Pothole: 20m`, `Water Leak: 15m`, `Streetlight: 10m`).
- **Cross-Claim SHA-256 Photo Deduplication**: Automatically catches contractors recycling photos across multiple claims.

### 2. Automated Invoice Gatekeeping, 10% Retention & MFMA Compliance
- **MFMA Section 65 Segregation of Duties (`server/auth.js`)**: Signed HS256 JWT RBAC (plus Microsoft Entra ID / SITA `gov.za` OIDC adapter) prevents the same official from dispatching work and authorising EFT payouts.
- **National Treasury CSD & SARS Tax Pin Gate (`server/integrations/csdClient.js`)**: Blocks payment certificates if a contractor's CSD tax status is `NON_COMPLIANT`.
- **Audit-Ready Completion Certificates & MayCo Briefs**: Printable PDF Completion Certificates (`CERT-MFMA-2026-XXXX`) with automatic **10% Defects Retention** (`Gross → -10% Retention → 90% Net EFT`), **mSCOA Vote Codes**, and a printable **Mayoral Committee (MayCo) Executive Brief**.
- **Certified Finance Payout CSV (`/api/certificates/export-batch`)**: Strictly excludes unverified and flagged ghost-contractor claims.

### 3. Resident Portal, Case Numbers & Crowd-QA (`src/components/ResidentPortal.jsx`)
- **Zero-Download Fault Intake + Optional Photo**: Residents can optionally take or attach a photo of a burst pipe, pothole, or dark streetlight (stored separately so contractor live-camera checks remain unspoofable).
- **Smart 50m Duplicate Merge**: Prevents call-centre spam by merging nearby duplicate reports and escalating community priority.
- **Official Case Numbers & Live 4-Step Tracker**: Issues `BP-2026-Wxx-xxxx` receipts with Copy, Save to WhatsApp, and a live 4-stage tracker (`GET /api/public/track/:ref`).
- **Resident Crowd-QA Payout Hold**: Residents confirm `👍 Fixed Properly` or flag `👎 Still Broken / Poor Quality` — disputes automatically hold contractor payout before the 30-day MFMA cycle clears.
- **POPIA Compliance**: Explicit Act 4 of 2013 consent + automatic phone masking (`+2782 *** 1029`) in public feeds.

### 4. Offline-First Multilingual Contractor Field PWA & WhatsApp Cloud API
- **Languages**: English, **isiZulu**, **Sesotho**, **Afrikaans**, and **Pure Icon-Driven Mode** (`1️⃣ 📍 ≤ 20m → 2️⃣ 📷 → 3️⃣ ✅`), plus Service Worker (`public/sw.js`) & offline queue for rural/load-shedding resilience.
- **Meta WhatsApp Business Cloud API (`server/integrations/whatsappCloud.js`)**: Outbound verified Before & After proof cards to Ward Councillors + live inbound webhook (`GET/POST /api/webhooks/whatsapp`).

---

## Demo Official Roles (Password: `Password123!`)

| Role | Email | Permissions (MFMA Sec. 65) |
| :--- | :--- | :--- |
| **CFO / MFMA Gatekeeper** | `cfo@sedibeng.gov.za` | Issue Completion Certificates & Freeze Payouts (Segregated from Dispatch) |
| **PMU Verification Engineer** | `pmu@sedibeng.gov.za` | Technical QA, Certificate Issuance & Subcontractor Dispatch |
| **District Dispatch Officer** | `dispatch@sedibeng.gov.za` | Log & Dispatch Contractors Only (Blocked `HTTP 403` from Payment Approval) |
| **Executive Mayor** | `mayor@sedibeng.gov.za` | Read-Only Oversight & Printable MayCo Council Brief |

---

## Quick Start (Local)

```bash
npm install
npm test
npm run seed
npm run build
npm start
```

Open **http://localhost:4000** (or run `npm run dev` for hot-reloading Vite + Express on port `5173`).

## South African Cloud Deployment (`af-south-1` Cape Town / Azure SA North)

```bash
cp .env.example .env
docker compose up -d --build
```

Includes `Dockerfile`, `docker-compose.yml` (Node 24 + PostgreSQL 16 pinned to `Africa/Johannesburg`), and `server/storage/postgresSchema.sql`.
