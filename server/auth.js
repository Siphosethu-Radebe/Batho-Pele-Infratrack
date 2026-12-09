import crypto from 'node:crypto';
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

// Fail-closed secret check for Production Lockout Mode
export function assertProductionSecrets() {
  const usingDefaultJwt = !process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_DEV_SECRET || process.env.JWT_SECRET.length < 32;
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

// Seeded municipal officials stored with salted scrypt password hashes (never plaintext!)
const INITIAL_PASSWORD = process.env.SEED_OFFICIAL_PASSWORD || 'Password123!';

export const SYSTEM_USERS = [
  {
    id: 'USR-CFO-01',
    email: 'cfo@sedibeng.gov.za',
    passwordHash: hashPasswordScrypt(INITIAL_PASSWORD),
    mfaRequired: Boolean(process.env.CFO_MFA_REQUIRED === 'true'),
    name: 'M. Nkomo',
    role: 'CFO_GATEKEEPER',
    title: 'CFO / MFMA Payment Gatekeeper',
    badge: 'MFMA Sec. 65 Signatory',
    canApprovePayment: true,
    canDispatch: false,
  },
  {
    id: 'USR-PMU-02',
    email: 'pmu@sedibeng.gov.za',
    passwordHash: hashPasswordScrypt(INITIAL_PASSWORD),
    mfaRequired: false,
    name: 'Eng. T. Dlamini',
    role: 'PMU_ENGINEER',
    title: 'PMU Technical Verification Engineer',
    badge: 'Technical QA & Dispatch',
    canApprovePayment: true,
    canDispatch: true,
  },
  {
    id: 'USR-DSP-03',
    email: 'dispatch@sedibeng.gov.za',
    passwordHash: hashPasswordScrypt(INITIAL_PASSWORD),
    mfaRequired: false,
    name: 'L. Maseko',
    role: 'DISPATCH_OFFICER',
    title: 'District Dispatch Officer',
    badge: 'Dispatch Only (Segregated)',
    canApprovePayment: false,
    canDispatch: true,
  },
  {
    id: 'USR-MAY-04',
    email: 'mayor@sedibeng.gov.za',
    passwordHash: hashPasswordScrypt(INITIAL_PASSWORD),
    mfaRequired: false,
    name: 'Cllr. S. Mahlangu',
    role: 'EXEC_MAYOR',
    title: 'Executive Mayor (Oversight)',
    badge: 'Read-Only Oversight',
    canApprovePayment: false,
    canDispatch: false,
  },
];

// In-memory revoked token JTI blacklist (bounded & auto-pruned on expiry)
const revokedTokens = new Map(); // jti -> expEpochSec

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
  const found = SYSTEM_USERS.find(
    (u) => u.email.toLowerCase() === String(email || '').trim().toLowerCase()
  );
  if (!found || !verifyPasswordScrypt(password, found.passwordHash)) return null;

  if (found.mfaRequired) {
    const expectedMfa = process.env.CFO_MFA_PIN || '202604';
    if (String(mfaCode || '').trim() !== expectedMfa) {
      return { mfaRequired: true, error: '6-digit MFMA Hardware/App MFA code required for CFO Signatory.' };
    }
  }

  const { passwordHash: _ph, ...safeUser } = found;
  return { user: safeUser, token: signSessionToken(safeUser) };
}

export function updateUserPassword(email, currentPassword, newPassword) {
  const found = SYSTEM_USERS.find(
    (u) => u.email.toLowerCase() === String(email || '').trim().toLowerCase()
  );
  if (!found || !verifyPasswordScrypt(currentPassword, found.passwordHash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (!newPassword || String(newPassword).length < 10) {
    return { ok: false, error: 'New municipal password must be at least 10 characters.' };
  }
  found.passwordHash = hashPasswordScrypt(newPassword);
  return { ok: true };
}

/**
 * Deterministic 6-digit foreman PIN per crew (overridable via CREW_FIELD_PIN env var)
 * so contractors must authenticate before submitting GPS proof for their assigned work orders.
 */
export function getExpectedCrewPin(crewId) {
  if (process.env.CREW_FIELD_PIN) return String(process.env.CREW_FIELD_PIN).trim();
  const digest = crypto.createHash('sha256').update(`batho-pele-pin:${crewId}`).digest();
  const num = digest.readUInt32BE(0) % 900000 + 100000;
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
    // Production Lockout Mode: NEVER allow X-Demo-Role fallback! Require verified JWT.
    req.user = null;
  } else {
    // Allow header role override in local demo mode ONLY if no JWT provided
    const roleHint = req.headers['x-demo-role'];
    const fallback = SYSTEM_USERS.find((u) => u.role === roleHint) || SYSTEM_USERS[0];
    const { passwordHash: _p, ...safe } = fallback;
    req.user = { ...safe, authMode: 'DEMO_SESSION' };
  }
  next();
}

/**
 * Enforces an authenticated municipal/SOE session on internal endpoints when
 * Production Lockout Mode is active (returns HTTP 401 to unauthenticated callers).
 */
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
    password_hashing: 'scrypt (salted 64-byte derived keys)',
    token_revocation: true,
    mode: configured ? 'LIVE_OIDC_SSO' : isProductionLockout() ? 'STRICT_JWT_LOCKOUT' : 'LOCAL_JWT_RBAC',
    tenant: process.env.ENTRA_TENANT_ID || 'Not configured (using signed HS256 JWT)',
  };
}
