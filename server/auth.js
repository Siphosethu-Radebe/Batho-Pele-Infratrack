import crypto from 'node:crypto';
import { isProductionLockout } from './security.js';

const JWT_SECRET = process.env.JWT_SECRET || 'batho-pele-dev-mfma-secret-change-in-prod';

export const SYSTEM_USERS = [
  {
    id: 'USR-CFO-01',
    email: 'cfo@sedibeng.gov.za',
    password: 'Password123!',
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
    password: 'Password123!',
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
    password: 'Password123!',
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
    password: 'Password123!',
    name: 'Cllr. S. Mahlangu',
    role: 'EXEC_MAYOR',
    title: 'Executive Mayor (Oversight)',
    badge: 'Read-Only Oversight',
    canApprovePayment: false,
    canDispatch: false,
  },
];

function b64url(str) {
  return Buffer.from(str).toString('base64url');
}

export function signSessionToken(user) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title,
      badge: user.badge,
      canApprovePayment: user.canApprovePayment,
      canDispatch: user.canDispatch,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 12 * 3600,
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
    return decoded;
  } catch {
    return null;
  }
}

export function authenticateUser(email, password) {
  const found = SYSTEM_USERS.find(
    (u) => u.email.toLowerCase() === String(email || '').trim().toLowerCase()
  );
  if (!found || found.password !== password) return null;
  const { password: _pwd, ...safeUser } = found;
  return { user: safeUser, token: signSessionToken(safeUser) };
}

export function attachAuthUser(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const decoded = verifySessionToken(bearer);
  if (decoded) {
    req.user = { ...decoded, authMode: 'SIGNED_JWT' };
  } else if (isProductionLockout()) {
    // Production Lockout Mode: NEVER allow X-Demo-Role fallback! Require verified JWT.
    req.user = null;
  } else {
    // Allow header role override in local demo mode ONLY if no JWT provided
    const roleHint = req.headers['x-demo-role'];
    const fallback = SYSTEM_USERS.find((u) => u.role === roleHint) || SYSTEM_USERS[0];
    const { password: _p, ...safe } = fallback;
    req.user = { ...safe, authMode: 'DEMO_SESSION' };
  }
  next();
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
    mode: configured ? 'LIVE_OIDC_SSO' : isProductionLockout() ? 'STRICT_JWT_LOCKOUT' : 'LOCAL_JWT_RBAC',
    tenant: process.env.ENTRA_TENANT_ID || 'Not configured (using signed HS256 JWT)',
  };
}
