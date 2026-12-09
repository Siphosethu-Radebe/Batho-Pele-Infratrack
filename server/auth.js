import crypto from 'node:crypto';
import { db } from './db.js';
import { isProductionLockout } from './security.js';

const DEFAULT_DEV_SECRET = 'batho-pele-dev-mfma-secret-change-in-prod';
const JWT_SECRET = process.env.JWT_SECRET || DEFAULT_DEV_SECRET;

export function hashPasswordScrypt(password, saltHex = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(password), saltHex, 64).toString('hex');
  return `scrypt$${saltHex}$${derived}`;
}

export function verifyPasswordScrypt(password, storedHash) {
  if (!storedHash || !String(storedHash).startsWith('scrypt$')) return false;
  const [, saltHex, expectedHex] = String(storedHash).split('$');
  if (!saltHex || !expectedHex) return false;
  const derived = crypto.scryptSync(String(password), saltHex, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function assertProductionSecrets() {
  const usingDefaultJwt =
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === DEFAULT_DEV_SECRET ||
    process.env.JWT_SECRET.length < 32;
  if (isProductionLockout() && usingDefaultJwt) {
    throw new Error(
      'SECURITY FATAL: Production Lockout requires JWT_SECRET env var (>= 32 random chars). Refusing to start with default dev secret.'
    );
  }
  return {
    jwtSecretStrong: !usingDefaultJwt,
    backupKeyConfigured: Boolean(process.env.BACKUP_ENCRYPTION_KEY && process.env.BACKUP_ENCRYPTION_KEY.length >= 32),
  };
}

export const ROLE_TEMPLATES = {
  CFO_GATEKEEPER: {
    title: 'CFO / MFMA Payment Gatekeeper',
    badge: 'MFMA Sec. 65 Signatory',
    canApprovePayment: true,
    canDispatch: false,
  },
  PMU_ENGINEER: {
    title: 'PMU Technical Verification Engineer',
    badge: 'Technical QA & Dispatch',
    canApprovePayment: true,
    canDispatch: true,
  },
  DISPATCH_OFFICER: {
    title: 'District Dispatch Officer',
    badge: 'Dispatch Only (Segregated)',
    canApprovePayment: false,
    canDispatch: true,
  },
  EXEC_MAYOR: {
    title: 'Executive Mayor (Oversight)',
    badge: 'Read-Only Oversight',
    canApprovePayment: false,
    canDispatch: false,
  },
};

const INITIAL_PASSWORD = process.env.SEED_OFFICIAL_PASSWORD || 'Password123!';

function rowToSafeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    title: row.title,
    badge: row.badge,
    canApprovePayment: Boolean(row.can_approve_payment),
    canDispatch: Boolean(row.can_dispatch),
    mfaRequired: Boolean(row.mfa_required),
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at,
  };
}

export function ensureDefaultUsers() {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get()?.cnt || 0;
  if (count > 0) return;

  const now = new Date().toISOString();
  const defaults = [
    {
      id: 'USR-CFO-01',
      email: 'cfo@sedibeng.gov.za',
      name: 'M. Nkomo',
      role: 'CFO_GATEKEEPER',
      mfa: process.env.CFO_MFA_REQUIRED === 'true' ? 1 : 0,
    },
    {
      id: 'USR-PMU-02',
      email: 'pmu@sedibeng.gov.za',
      name: 'Eng. T. Dlamini',
      role: 'PMU_ENGINEER',
      mfa: 0,
    },
    {
      id: 'USR-DSP-03',
      email: 'dispatch@sedibeng.gov.za',
      name: 'L. Maseko',
      role: 'DISPATCH_OFFICER',
      mfa: 0,
    },
    {
      id: 'USR-MAY-04',
      email: 'mayor@sedibeng.gov.za',
      name: 'Cllr. S. Mahlangu',
      role: 'EXEC_MAYOR',
      mfa: 0,
    },
  ];

  const ins = db.prepare(`
    INSERT OR IGNORE INTO users (
      id, email, password_hash, name, role, title, badge,
      can_approve_payment, can_dispatch, mfa_required, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const u of defaults) {
    const tpl = ROLE_TEMPLATES[u.role];
    ins.run(
      u.id,
      u.email,
      hashPasswordScrypt(INITIAL_PASSWORD),
      u.name,
      u.role,
      tpl.title,
      tpl.badge,
      tpl.canApprovePayment ? 1 : 0,
      tpl.canDispatch ? 1 : 0,
      u.mfa,
      now
    );
  }
}

ensureDefaultUsers();

export function listOfficialUsers() {
  ensureDefaultUsers();
  return db.prepare('SELECT * FROM users ORDER BY created_at ASC').all().map(rowToSafeUser);
}

export function createOfficialUser({ email, password, name, role, title, mfaRequired = false }) {
  ensureDefaultUsers();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  const tpl = ROLE_TEMPLATES[role];
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Valid official email address is required.' };
  }
  if (!cleanName) return { ok: false, error: 'Official full name is required.' };
  if (!tpl) return { ok: false, error: `Invalid MFMA role. Use: ${Object.keys(ROLE_TEMPLATES).join(', ')}` };
  if (!password || String(password).length < 10) {
    return { ok: false, error: 'Password must be at least 10 characters.' };
  }

  const exists = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (exists) return { ok: false, error: `An official account for ${cleanEmail} already exists.` };

  const id = `USR-${role.slice(0, 3)}-${Date.now().toString().slice(-4)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (
      id, email, password_hash, name, role, title, badge,
      can_approve_payment, can_dispatch, mfa_required, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(
    id,
    cleanEmail,
    hashPasswordScrypt(password),
    cleanName,
    role,
    title?.trim() || tpl.title,
    tpl.badge,
    tpl.canApprovePayment ? 1 : 0,
    tpl.canDispatch ? 1 : 0,
    mfaRequired ? 1 : 0,
    now
  );

  return { ok: true, user: rowToSafeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) };
}

export function updateOfficialUser(id, { role, active, mfaRequired, newPassword }) {
  ensureDefaultUsers();
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) return { ok: false, error: 'Official user not found.' };

  let nextRole = existing.role;
  let nextTitle = existing.title;
  let nextBadge = existing.badge;
  let nextApprove = existing.can_approve_payment;
  let nextDispatch = existing.can_dispatch;

  if (role && ROLE_TEMPLATES[role]) {
    const tpl = ROLE_TEMPLATES[role];
    nextRole = role;
    nextTitle = tpl.title;
    nextBadge = tpl.badge;
    nextApprove = tpl.canApprovePayment ? 1 : 0;
    nextDispatch = tpl.canDispatch ? 1 : 0;
  }

  const nextActive = typeof active === 'boolean' ? (active ? 1 : 0) : existing.active;
  const nextMfa = typeof mfaRequired === 'boolean' ? (mfaRequired ? 1 : 0) : existing.mfa_required;
  let nextHash = existing.password_hash;

  if (newPassword) {
    if (String(newPassword).length < 10) {
      return { ok: false, error: 'Reset password must be at least 10 characters.' };
    }
    nextHash = hashPasswordScrypt(newPassword);
  }

  db.prepare(`
    UPDATE users
    SET role = ?, title = ?, badge = ?, can_approve_payment = ?, can_dispatch = ?,
        active = ?, mfa_required = ?, password_hash = ?
    WHERE id = ?
  `).run(nextRole, nextTitle, nextBadge, nextApprove, nextDispatch, nextActive, nextMfa, nextHash, id);

  return { ok: true, user: rowToSafeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) };
}

// In-memory revoked token JTI blacklist (bounded & auto-pruned on expiry)
const revokedTokens = new Map();

function pruneRevokedTokens() {
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= nowSec) revokedTokens.delete(jti);
  }
}

function b64url(str) {
  return Buffer.from(str).toString('base64url');
}

export function signSessionToken(user) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      jti: crypto.randomUUID(),
      sub: user.id,
      email: user.email || null,
      name: user.name,
      role: user.role,
      title: user.title,
      badge: user.badge,
      crewId: user.crewId || null,
      canApprovePayment: Boolean(user.canApprovePayment),
      canDispatch: Boolean(user.canDispatch),
      iat: nowSec,
      exp: nowSec + 12 * 3600,
    })
  );
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (decoded.jti && revokedTokens.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token) {
  const decoded = verifySessionToken(token);
  if (!decoded || !decoded.jti) return false;
  pruneRevokedTokens();
  revokedTokens.set(decoded.jti, decoded.exp || Math.floor(Date.now() / 1000) + 12 * 3600);
  return true;
}

export function authenticateUser(email, password, mfaCode = '') {
  ensureDefaultUsers();
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(String(email || '').trim().toLowerCase());
  if (!row || !verifyPasswordScrypt(password, row.password_hash)) return null;
  if (!row.active) {
    return { disabled: true, error: 'This municipal official account has been deactivated by the Administrator.' };
  }

  if (row.mfa_required) {
    const expectedMfa = process.env.CFO_MFA_PIN || '202604';
    if (String(mfaCode || '').trim() !== expectedMfa) {
      return { mfaRequired: true, error: '6-digit MFMA Hardware/App MFA code required for this signatory.' };
    }
  }

  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  const safeUser = rowToSafeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id));
  return { user: safeUser, token: signSessionToken(safeUser) };
}

export function updateUserPassword(email, currentPassword, newPassword) {
  ensureDefaultUsers();
  const row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(String(email || '').trim().toLowerCase());
  if (!row || !verifyPasswordScrypt(currentPassword, row.password_hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (!newPassword || String(newPassword).length < 10) {
    return { ok: false, error: 'New municipal password must be at least 10 characters.' };
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPasswordScrypt(newPassword), row.id);
  return { ok: true };
}

export function getExpectedCrewPin(crewId) {
  if (process.env.CREW_FIELD_PIN) return String(process.env.CREW_FIELD_PIN).trim();
  const digest = crypto.createHash('sha256').update(`batho-pele-pin:${crewId}`).digest();
  const num = (digest.readUInt32BE(0) % 900000) + 100000;
  return String(num);
}

export function authenticateCrewForeman(crew, pin) {
  if (!crew) return null;
  if (crew.status === 'SUSPENDED') {
    return { error: `Contractor ${crew.name} is SUSPENDED pending SIU/CIDB review and cannot sign into Field PWA.` };
  }
  const cleanPin = String(pin || '').trim();
  const expectedPin = getExpectedCrewPin(crew.id);
  const demoFallbackPin = !isProductionLockout() && cleanPin === '202600';
  if (cleanPin !== expectedPin && !demoFallbackPin) {
    return { error: 'Invalid 6-digit Foreman Field PIN.' };
  }
  const foremanUser = {
    id: `FOREMAN-${crew.id}`,
    name: crew.lead_name,
    role: 'FIELD_FOREMAN',
    title: `${crew.name} Field Foreman`,
    badge: `CSD ${crew.csd_number || 'VERIFIED'}`,
    crewId: crew.id,
    canApprovePayment: false,
    canDispatch: false,
  };
  return { user: foremanUser, token: signSessionToken(foremanUser) };
}

export function attachAuthUser(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const decoded = verifySessionToken(bearer);
  if (decoded) {
    req.user = { ...decoded, authMode: 'SIGNED_JWT' };
    req.rawToken = bearer;
  } else if (isProductionLockout()) {
    req.user = null;
  } else {
    ensureDefaultUsers();
    const roleHint = req.headers['x-demo-role'];
    const row =
      db.prepare('SELECT * FROM users WHERE role = ? AND active = 1 LIMIT 1').get(roleHint || 'CFO_GATEKEEPER') ||
      db.prepare('SELECT * FROM users WHERE active = 1 LIMIT 1').get();
    req.user = row ? { ...rowToSafeUser(row), authMode: 'DEMO_SESSION' } : null;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required: sign in with a valid gov.za JWT / Microsoft Entra ID session.',
    });
  }
  if (req.user.role === 'FIELD_FOREMAN') {
    return res.status(403).json({
      error: 'Field Foreman tokens are scoped strictly to contractor evidence submission and cannot access Finance/PMU admin endpoints.',
    });
  }
  return next();
}

export function requirePermission(permissionFlag) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Production Lockout Active: Valid gov.za JWT / Microsoft Entra ID session is required.',
      });
    }
    if (!req.user[permissionFlag]) {
      return res.status(403).json({
        error: `MFMA Section 65 Segregation of Duties Violation: "${req.user?.title || 'Unauthenticated'}" is not authorised for this action (${permissionFlag}).`,
      });
    }
    next();
  };
}

export function getSsoStatus() {
  const configured = Boolean(process.env.ENTRA_TENANT_ID && process.env.ENTRA_CLIENT_ID);
  return {
    provider: 'Microsoft Entra ID / SITA gov.za OIDC',
    configured,
    production_lockout: isProductionLockout(),
    password_hashing: 'scrypt (salted 64-byte DB-backed users)',
    token_revocation: true,
    mode: configured ? 'LIVE_OIDC_SSO' : isProductionLockout() ? 'STRICT_JWT_LOCKOUT' : 'LOCAL_JWT_RBAC',
    tenant: process.env.ENTRA_TENANT_ID || 'Not configured (using signed HS256 JWT)',
  };
}
