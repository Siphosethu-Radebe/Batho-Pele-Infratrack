import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'infratrack.db');
export const BACKUPS_DIR = path.join(__dirname, 'backups');

fs.mkdirSync(BACKUPS_DIR, { recursive: true });

function deriveAes256Key() {
  const rawSecret =
    process.env.BACKUP_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'batho-pele-sa-popia-backup-master-key-dev';
  return crypto.createHash('sha256').update(String(rawSecret)).digest();
}

/**
 * Creates a real AES-256-GCM authenticated encrypted snapshot of the SQLite database,
 * along with a plaintext JSON integrity manifest containing its SHA-256 checksum.
 */
export function createEncryptedDbBackup(actor = 'Automated POPIA Backup Scheduler') {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error('SQLite database file not found for backup.');
  }

  const plaintext = fs.readFileSync(DB_PATH);
  const key = deriveAes256Key();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Binary format: [12-byte IV][16-byte GCM AuthTag][AES-256-GCM Ciphertext]
  const payload = Buffer.concat([iv, authTag, ciphertext]);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `infratrack-popia-backup-${stamp}.db.enc`;
  const fullPath = path.join(BACKUPS_DIR, filename);
  fs.writeFileSync(fullPath, payload);

  const plaintextSha256 = crypto.createHash('sha256').update(plaintext).digest('hex');
  const encryptedSha256 = crypto.createHash('sha256').update(payload).digest('hex');

  const manifest = {
    filename,
    algorithm: 'AES-256-GCM',
    created_at: new Date().toISOString(),
    created_by: actor,
    plaintext_bytes: plaintext.length,
    encrypted_bytes: payload.length,
    plaintext_sha256: plaintextSha256,
    encrypted_sha256: encryptedSha256,
    region: process.env.CLOUD_REGION || 'af-south-1 (Cape Town)',
    key_source: process.env.BACKUP_ENCRYPTION_KEY ? 'ENV_KMS_KEY' : 'DERIVED_LOCAL_KEY',
  };

  fs.writeFileSync(path.join(BACKUPS_DIR, `${filename}.manifest.json`), JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

/**
 * Verifies an AES-256-GCM encrypted backup can be authenticated and decrypted cleanly.
 */
export function verifyEncryptedBackup(filename) {
  const safeName = path.basename(filename);
  const fullPath = path.join(BACKUPS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return { valid: false, error: 'Backup file not found' };
  }
  try {
    const raw = fs.readFileSync(fullPath);
    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = deriveAes256Key();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const sha256 = crypto.createHash('sha256').update(decrypted).digest('hex');
    return {
      valid: true,
      filename: safeName,
      decrypted_bytes: decrypted.length,
      plaintext_sha256: sha256,
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

export function listEncryptedBackups() {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.manifest.json'))
    .sort()
    .reverse();

  return files.slice(0, 20).map((mf) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(BACKUPS_DIR, mf), 'utf8'));
    } catch {
      return null;
    }
  }).filter(Boolean);
}

export function getBackupStatus() {
  const backups = listEncryptedBackups();
  return {
    encryption: 'AES-256-GCM (Authenticated)',
    key_configured: Boolean(process.env.BACKUP_ENCRYPTION_KEY),
    schedule: 'Automated Daily 02:00 SAST + On-Demand CFO Trigger',
    backups_count: backups.length,
    latest_backup: backups[0] || null,
  };
}
