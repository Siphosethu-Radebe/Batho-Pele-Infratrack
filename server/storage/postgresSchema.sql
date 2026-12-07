-- Batho Pele InfraTrack — Production PostgreSQL Schema (POPIA / MFMA / mSCOA Ready)
-- Target: AWS RDS Cape Town (af-south-1) / Azure South Africa North / SITA Cloud

CREATE TABLE IF NOT EXISTS wards (
  ward_number INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  councillor_name TEXT NOT NULL,
  councillor_whatsapp TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  population INTEGER NOT NULL,
  annual_maintenance_budget_zar BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS crews (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  department TEXT NOT NULL,
  csd_number TEXT,
  csd_tax_status TEXT NOT NULL DEFAULT 'COMPLIANT',
  cidb_grade TEXT,
  vehicle_reg TEXT NOT NULL,
  lead_name TEXT NOT NULL,
  lead_phone TEXT NOT NULL,
  status TEXT NOT NULL,
  current_lat DOUBLE PRECISION NOT NULL,
  current_lng DOUBLE PRECISION NOT NULL,
  last_ping_at TIMESTAMPTZ NOT NULL,
  trust_score INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS work_orders (
  id TEXT PRIMARY KEY,
  case_number TEXT NOT NULL DEFAULT '',
  client_entity TEXT NOT NULL,
  mscoa_vote_code TEXT NOT NULL DEFAULT '0140-2210-RDS',
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  ward_number INTEGER NOT NULL REFERENCES wards(ward_number),
  suburb TEXT NOT NULL,
  street_address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  assigned_crew_id TEXT REFERENCES crews(id),
  sla_hours INTEGER NOT NULL,
  reported_by TEXT NOT NULL,
  estimated_cost_zar BIGINT NOT NULL,
  claimed_cost_zar BIGINT NOT NULL DEFAULT 0,
  invoice_number TEXT,
  invoice_status TEXT NOT NULL DEFAULT 'UNBILLED',
  certificate_number TEXT,
  materials_used TEXT,
  before_photo_url TEXT,
  before_lat DOUBLE PRECISION,
  before_lng DOUBLE PRECISION,
  before_captured_at TIMESTAMPTZ,
  before_distance_m DOUBLE PRECISION,
  before_hash TEXT,
  before_capture_source TEXT,
  after_photo_url TEXT,
  after_lat DOUBLE PRECISION,
  after_lng DOUBLE PRECISION,
  after_captured_at TIMESTAMPTZ,
  after_distance_m DOUBLE PRECISION,
  after_hash TEXT,
  after_capture_source TEXT,
  repair_duration_min INTEGER,
  fraud_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_score INTEGER NOT NULL DEFAULT 0,
  verified_by TEXT,
  verification_notes TEXT,
  resident_reports_count INTEGER NOT NULL DEFAULT 1,
  resident_confirmations INTEGER NOT NULL DEFAULT 0,
  resident_disputes INTEGER NOT NULL DEFAULT 0,
  resident_qa_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
  resident_photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dispatched_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS certificates (
  cert_number TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL UNIQUE REFERENCES work_orders(id),
  client_entity TEXT NOT NULL,
  mscoa_vote_code TEXT NOT NULL,
  contractor_name TEXT NOT NULL,
  csd_number TEXT,
  csd_tax_status TEXT NOT NULL DEFAULT 'COMPLIANT',
  invoice_number TEXT,
  verified_amount_zar BIGINT NOT NULL,
  retention_pct INTEGER NOT NULL DEFAULT 10,
  retention_held_zar BIGINT NOT NULL DEFAULT 0,
  net_payable_zar BIGINT NOT NULL DEFAULT 0,
  before_distance_m DOUBLE PRECISION,
  after_distance_m DOUBLE PRECISION,
  repair_duration_min INTEGER,
  before_hash TEXT,
  after_hash TEXT,
  certificate_sha256 TEXT NOT NULL,
  issued_by TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_notifications (
  id BIGSERIAL PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id),
  recipient_name TEXT NOT NULL,
  recipient_role TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  ward_number INTEGER NOT NULL,
  message_body TEXT NOT NULL,
  certificate_number TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'DELIVERED_META_CLOUD',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resident_feedback (
  id BIGSERIAL PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id),
  resident_name TEXT NOT NULL,
  resident_phone TEXT,
  feedback_type TEXT NOT NULL,
  comment TEXT,
  photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  work_order_id TEXT,
  crew_id TEXT,
  actor TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'INFO',
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_orders_status ON work_orders(status);
CREATE INDEX IF NOT EXISTS idx_work_orders_ward ON work_orders(ward_number);
CREATE INDEX IF NOT EXISTS idx_work_orders_hashes ON work_orders(before_hash, after_hash);
CREATE INDEX IF NOT EXISTS idx_audit_logs_wo ON audit_logs(work_order_id, created_at DESC);
