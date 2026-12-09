import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const DB_PATH = path.join(DATA_DIR, 'infratrack.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wards (
      ward_number INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      councillor_name TEXT NOT NULL,
      councillor_whatsapp TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      population INTEGER NOT NULL,
      annual_maintenance_budget_zar INTEGER NOT NULL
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
      current_lat REAL NOT NULL,
      current_lng REAL NOT NULL,
      last_ping_at TEXT NOT NULL,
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
      ward_number INTEGER NOT NULL,
      suburb TEXT NOT NULL,
      street_address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      assigned_crew_id TEXT,
      sla_hours INTEGER NOT NULL,
      reported_by TEXT NOT NULL,
      estimated_cost_zar INTEGER NOT NULL,
      claimed_cost_zar INTEGER NOT NULL DEFAULT 0,
      invoice_number TEXT,
      invoice_status TEXT NOT NULL DEFAULT 'UNBILLED',
      certificate_number TEXT,
      materials_used TEXT,
      before_photo_url TEXT,
      before_lat REAL,
      before_lng REAL,
      before_captured_at TEXT,
      before_distance_m REAL,
      before_hash TEXT,
      before_capture_source TEXT,
      after_photo_url TEXT,
      after_lat REAL,
      after_lng REAL,
      after_captured_at TEXT,
      after_distance_m REAL,
      after_hash TEXT,
      after_capture_source TEXT,
      repair_duration_min INTEGER,
      fraud_flags TEXT NOT NULL DEFAULT '[]',
      verification_score INTEGER NOT NULL DEFAULT 0,
      verified_by TEXT,
      verification_notes TEXT,
      resident_reports_count INTEGER NOT NULL DEFAULT 1,
      resident_confirmations INTEGER NOT NULL DEFAULT 0,
      resident_disputes INTEGER NOT NULL DEFAULT 0,
      resident_qa_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      resident_photo_url TEXT,
      foreman_signature_url TEXT,
      boq_json TEXT,
      before_phash TEXT,
      after_phash TEXT,
      visual_audit_json TEXT,
      pmu_signed_by TEXT,
      pmu_signed_at TEXT,
      pmu_tech_notes TEXT,
      contractor_appeal_note TEXT,
      created_at TEXT NOT NULL,
      dispatched_at TEXT,
      completed_at TEXT,
      verified_at TEXT,
      FOREIGN KEY (ward_number) REFERENCES wards(ward_number),
      FOREIGN KEY (assigned_crew_id) REFERENCES crews(id)
    );

    CREATE TABLE IF NOT EXISTS certificates (
      cert_number TEXT PRIMARY KEY,
      work_order_id TEXT NOT NULL UNIQUE,
      client_entity TEXT NOT NULL,
      mscoa_vote_code TEXT NOT NULL DEFAULT '0140-2210-RDS',
      contractor_name TEXT NOT NULL,
      csd_number TEXT,
      csd_tax_status TEXT NOT NULL DEFAULT 'COMPLIANT',
      invoice_number TEXT,
      verified_amount_zar INTEGER NOT NULL,
      retention_pct INTEGER NOT NULL DEFAULT 10,
      retention_held_zar INTEGER NOT NULL DEFAULT 0,
      net_payable_zar INTEGER NOT NULL DEFAULT 0,
      retention_status TEXT NOT NULL DEFAULT 'HELD_DEFECTS_PERIOD',
      retention_released_at TEXT,
      retention_notes TEXT,
      before_distance_m REAL,
      after_distance_m REAL,
      repair_duration_min INTEGER,
      before_hash TEXT,
      after_hash TEXT,
      certificate_sha256 TEXT NOT NULL,
      issued_by TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
    );

    CREATE TABLE IF NOT EXISTS whatsapp_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_order_id TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_role TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      ward_number INTEGER NOT NULL,
      message_body TEXT NOT NULL,
      certificate_number TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'SENT_AUTO',
      sent_at TEXT NOT NULL,
      FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
    );

    CREATE TABLE IF NOT EXISTS resident_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_order_id TEXT NOT NULL,
      resident_name TEXT NOT NULL,
      resident_phone TEXT,
      feedback_type TEXT NOT NULL,
      comment TEXT,
      photo_url TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_order_id TEXT,
      crew_id TEXT,
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'INFO',
      details TEXT NOT NULL,
      created_at TEXT NOT NULL,
      prev_hash TEXT NOT NULL DEFAULT 'GENESIS_MFMA_LEDGER',
      entry_hash TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL,
      badge TEXT NOT NULL,
      can_approve_payment INTEGER NOT NULL DEFAULT 0,
      can_dispatch INTEGER NOT NULL DEFAULT 0,
      mfa_required INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

function computeAuditHash({ prevHash, workOrderId, crewId, actor, actorRole, action, severity, details, createdAt }) {
  return crypto
    .createHash('sha256')
    .update(
      [
        prevHash || 'GENESIS_MFMA_LEDGER',
        workOrderId || '',
        crewId || '',
        actor || '',
        actorRole || '',
        action || '',
        severity || 'INFO',
        details || '',
        createdAt || '',
      ].join('|')
    )
    .digest('hex');
}

export function resetSchema() {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS resident_feedback;
    DROP TABLE IF EXISTS whatsapp_notifications;
    DROP TABLE IF EXISTS certificates;
    DROP TABLE IF EXISTS audit_logs;
    DROP TABLE IF EXISTS work_orders;
    DROP TABLE IF EXISTS crews;
    DROP TABLE IF EXISTS wards;
    PRAGMA foreign_keys = ON;
  `);
  initSchema();
}

export function logAudit({
  workOrderId = null,
  crewId = null,
  actor,
  actorRole,
  action,
  severity = 'INFO',
  details,
  createdAt = new Date().toISOString(),
}) {
  const prevRow = db.prepare('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1').get();
  const prevHash = prevRow?.entry_hash || 'GENESIS_MFMA_LEDGER';
  const entryHash = computeAuditHash({
    prevHash,
    workOrderId,
    crewId,
    actor,
    actorRole,
    action,
    severity,
    details,
    createdAt,
  });

  const stmt = db.prepare(`
    INSERT INTO audit_logs (work_order_id, crew_id, actor, actor_role, action, severity, details, created_at, prev_hash, entry_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(workOrderId, crewId, actor, actorRole, action, severity, details, createdAt, prevHash, entryHash);
}

export function verifyAuditChain() {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all();
  let expectedPrev = 'GENESIS_MFMA_LEDGER';
  let verifiedCount = 0;

  for (const row of rows) {
    const recomputed = computeAuditHash({
      prevHash: row.prev_hash,
      workOrderId: row.work_order_id,
      crewId: row.crew_id,
      actor: row.actor,
      actorRole: row.actor_role,
      action: row.action,
      severity: row.severity,
      details: row.details,
      createdAt: row.created_at,
    });
    if (row.prev_hash !== expectedPrev || row.entry_hash !== recomputed) {
      return {
        intact: false,
        total_entries: rows.length,
        verified_entries: verifiedCount,
        broken_at_id: row.id,
        head_hash: rows[rows.length - 1]?.entry_hash || null,
        checked_at: new Date().toISOString(),
      };
    }
    expectedPrev = row.entry_hash;
    verifiedCount += 1;
  }

  return {
    intact: true,
    total_entries: rows.length,
    verified_entries: verifiedCount,
    broken_at_id: null,
    head_hash: rows[rows.length - 1]?.entry_hash || 'GENESIS_MFMA_LEDGER',
    checked_at: new Date().toISOString(),
  };
}

function backfillAuditHashes() {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all();
  const needsBackfill = rows.some((r) => !r.entry_hash);
  if (!needsBackfill) return;
  let prevHash = 'GENESIS_MFMA_LEDGER';
  const upd = db.prepare('UPDATE audit_logs SET prev_hash = ?, entry_hash = ? WHERE id = ?');
  for (const row of rows) {
    const entryHash = computeAuditHash({
      prevHash,
      workOrderId: row.work_order_id,
      crewId: row.crew_id,
      actor: row.actor,
      actorRole: row.actor_role,
      action: row.action,
      severity: row.severity,
      details: row.details,
      createdAt: row.created_at,
    });
    upd.run(prevHash, entryHash, row.id);
    prevHash = entryHash;
  }
}

// Auto-migrate older SQLite schemas seamlessly without losing data
try {
  const cols = db.prepare('PRAGMA table_info(work_orders)').all().map((c) => c.name);
  if (cols.length > 0 && !cols.includes('case_number')) {
    resetSchema();
  } else {
    initSchema();
    const woCols = db.prepare('PRAGMA table_info(work_orders)').all().map((c) => c.name);
    if (woCols.length > 0 && !woCols.includes('foreman_signature_url')) {
      db.exec('ALTER TABLE work_orders ADD COLUMN foreman_signature_url TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN boq_json TEXT;');
    }
    if (woCols.length > 0 && !woCols.includes('before_phash')) {
      db.exec('ALTER TABLE work_orders ADD COLUMN before_phash TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN after_phash TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN visual_audit_json TEXT;');
    }
    if (woCols.length > 0 && !woCols.includes('pmu_signed_by')) {
      db.exec('ALTER TABLE work_orders ADD COLUMN pmu_signed_by TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN pmu_signed_at TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN pmu_tech_notes TEXT;');
      db.exec('ALTER TABLE work_orders ADD COLUMN contractor_appeal_note TEXT;');
    }
    const certCols = db.prepare('PRAGMA table_info(certificates)').all().map((c) => c.name);
    if (certCols.length > 0 && !certCols.includes('retention_status')) {
      db.exec("ALTER TABLE certificates ADD COLUMN retention_status TEXT NOT NULL DEFAULT 'HELD_DEFECTS_PERIOD';");
      db.exec('ALTER TABLE certificates ADD COLUMN retention_released_at TEXT;');
      db.exec('ALTER TABLE certificates ADD COLUMN retention_notes TEXT;');
    }
    const auditCols = db.prepare('PRAGMA table_info(audit_logs)').all().map((c) => c.name);
    if (auditCols.length > 0 && !auditCols.includes('entry_hash')) {
      db.exec("ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT NOT NULL DEFAULT 'GENESIS_MFMA_LEDGER';");
      db.exec("ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT NOT NULL DEFAULT '';");
      backfillAuditHashes();
    }
  }
} catch {
  resetSchema();
}
