<p align="center">
  <img src="./public/logo.jpg" alt="Batho Pele InfraTrack — Official SA Municipal Civic Crest" width="180" />
</p>

# Batho Pele InfraTrack — South African External Contractor Verification & SLA Enforcement

A lightweight, offline-first **Proof-of-Work & Invoice Gatekeeping** platform designed specifically for **South African District & Local Municipalities** and **SOE subcontractors** (SANRAL, Eskom, Rand Water).

Instead of competing with 24-month enterprise municipal ERPs (SAP, Sebata Collaborator, mSCOA), Batho Pele InfraTrack plugs directly alongside them to close the accountability gap between fault logging and contractor payout.

## Core Differentiators

### 1. Anti-Fraud "Proof of Work" Engine (`server/verification.js`)
- **In-App Live Camera Only**: Phone gallery uploads are strictly disabled (`navigator.mediaDevices.getUserMedia` live viewfinder with burned-in GPS/timestamp HUD).
- **Strict 20-Meter GPS Geofence**: Contractors cannot close a pothole, water-leak, or streetlight job unless their Haversine GPS distance is `≤ 20m` from the fault pin.
- **Minimum Repair Time Window**: Enforces category-specific minimum elapsed durations between Before and After captures (Potholes: 20 min, Water Leaks: 15 min, Streetlights: 10 min) to catch drive-by or staged claims.
- **Cross-Claim SHA-256 Photo Deduplication**: Automatically catches contractors recycling the same repaired photo across multiple invoices.

### 2. Automated Invoice Gatekeeping & Completion Certificates
- Generates a cryptographically sealed **MFMA Verified Completion Certificate (`CERT-MFMA-2026-XXXX`)** per verified repair with printable audit-ready PDF output.
- Exports a **Certified Finance Payout Batch CSV** (`/api/certificates/export-batch`) containing *only* certified jobs — ghost-contractor and unverified claims are automatically excluded.

### 3. Offline-First & Zero-Training Multilingual Field PWA
- Built with a Service Worker (`public/sw.js`) and `localStorage` offline queue for rural/peri-urban areas and load-shedding blackouts.
- Instant language switcher for field crews: **English**, **isiZulu**, **Sesotho**, **Afrikaans**, and **Pure Icon-Driven Mode** (`1️⃣ 📍 20m → 2️⃣ 📷 → 3️⃣ ✅`).

### 4. WhatsApp Integration for Ward Councillors & Foremen
- Automatically logs and prepares a verified **Before & After WhatsApp Proof Card** to the relevant Ward Councillor whenever a repair is certified.
- Includes one-click **Open in WhatsApp (`wa.me`)** pre-filled messaging and **Download Shareable PNG Card** for community WhatsApp groups.

## Running Locally

```bash
npm install
npm run seed
npm run dev
```

- **Dev Frontend:** `http://localhost:5173`
- **API & SQLite (`node:sqlite`):** `http://localhost:4000`

### Production Single-Port Run

```bash
npm run build
npm start
```

Open `http://localhost:4000`.
