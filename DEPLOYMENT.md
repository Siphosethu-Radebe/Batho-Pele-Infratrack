# Batho Pele InfraTrack — Production Deployment & Security Runbook

## 1. Recommended South African Cloud Architecture (POPIA `af-south-1`)
- **Compute:** Docker container (`Dockerfile`) on AWS Cape Town (`af-south-1`), Azure South Africa North, Railway, or SITA Government Cloud.
- **Edge Security:** Place **Cloudflare WAF / AWS WAF** in front of port `4000` with **TLS 1.3 HTTPS enforced** and DDoS rate-limiting rules.
- **Database:** PostgreSQL 16 (DDL included at `server/storage/postgresSchema.sql`) in a private VPC subnet, or persistent encrypted volume for SQLite WAL single-municipality pilots.
- **Object Storage:** AWS S3 (`af-south-1`) or Cloudflare R2 using the built-in zero-dependency SigV4 driver (`server/storage/objectStorage.js`).

## 2. Mandatory Production Environment Variables (`.env`)
Copy `.env.example` to `.env` and populate **every** production secret before running with `NODE_ENV=production`:

```bash
NODE_ENV=production
PRODUCTION_LOCKOUT=true
DEMO_MODE=false
PORT=4000
TZ=Africa/Johannesburg
CLOUD_REGION=af-south-1

# Mandatory: >= 32 random hex characters (server fails closed in production if weak/default)
JWT_SECRET=<openssl rand -hex 32>
BACKUP_ENCRYPTION_KEY=<openssl rand -hex 32>
ALLOWED_ORIGINS=https://infratrack.municipality.gov.za

# Optional 6-digit MFA gate for CFO Signatories
CFO_MFA_REQUIRED=true
CFO_MFA_PIN=<6-digit-cfo-mfa-code>

# Microsoft Entra ID (gov.za OIDC SSO)
ENTRA_TENANT_ID=
ENTRA_CLIENT_ID=
ENTRA_CLIENT_SECRET=

# Google Gemini 2.5 Flash Multimodal Civil Inspector
GEMINI_API_KEY=
GEMINI_VISION_MODEL=gemini-2.5-flash

# Meta WhatsApp Business Cloud API + HMAC-SHA256 Webhook Verification
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_APP_SECRET=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=<random-token>

# South African Zero-Data USSD (*134*22846#) & SMS (Africa's Talking / Clickatell)
USSD_SHORTCODE=*134*22846#
USSD_WEBHOOK_SECRET=<random-secret>
AFRICASTALKING_USERNAME=
AFRICASTALKING_API_KEY=

# National Treasury CSD API
CSD_API_URL=
CSD_API_KEY=

# Cloud Object Storage (AWS S3 af-south-1 or Cloudflare R2)
S3_REGION=af-south-1
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_KMS_KEY_ID=
```

## 3. Deploy with Docker Compose
```bash
docker compose up -d --build
```
Verify health:
```bash
curl -fsS https://infratrack.municipality.gov.za/api/health
```

## 4. First-Boot Production Security Checklist
1. Sign in as `cfo@sedibeng.gov.za` and immediately **rotate all seeded official passwords** via **Sign In -> Change Password** or **Admin & Governance**.
2. Open **PMU & Finance Gate -> ERP & Cloud** and confirm **Pre-Deployment OWASP / SITA / POPIA Security Posture** reads **10 / 10 (100%)**.
3. Trigger an initial **AES-256-GCM Encrypted POPIA Database Backup** and click **Verify Decryption ✓**.
4. Configure Meta WhatsApp webhook to `https://<your-domain>/api/webhooks/whatsapp` and Africa's Talking USSD callback to `https://<your-domain>/api/webhooks/ussd`.
5. Run `npm audit --omit=dev` and `npm test` in CI before every release.
