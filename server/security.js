import crypto from 'node:crypto';

/**
 * Production Security Middleware & Cryptographic Guards:
 * - Zero-dependency sliding-window IP rate limiter (brute-force & spam protection)
 * - Explicit CORS origin allowlist (blocks arbitrary cross-origin API calls)
 * - Hardened gov.za HTTP security headers including Content-Security-Policy (CSP)
 * - Constant-time HMAC-SHA256 webhook signature verifier (Meta WhatsApp Cloud API)
 * - OWASP CSV Formula Injection sanitizer (=, +, -, @, \t, \r)
 * - Environment-driven Production Lockout Mode helper
 */

export function isProductionLockout() {
  if (String(process.env.PRODUCTION_LOCKOUT || '').toLowerCase() === 'true') return true;
  if (String(process.env.DEMO_MODE || '').toLowerCase() === 'false') return true;
  return String(process.env.NODE_ENV || '').toLowerCase() === 'production';
}

export function buildCorsOptions() {
  const rawList = String(process.env.ALLOWED_ORIGINS || '').trim();
  const explicitOrigins = rawList
    ? rawList.split(',').map((o) => o.trim()).filter(Boolean)
    : ['http://localhost:4000', 'http://localhost:5173', 'http://127.0.0.1:4000', 'http://127.0.0.1:5173'];

  return {
    origin(origin, callback) {
      // Allow same-origin requests / server-to-server webhooks without Origin header
      if (!origin) return callback(null, true);
      if (explicitOrigins.includes(origin) || explicitOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS Policy Blocked: Origin "${origin}" is not in ALLOWED_ORIGINS.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  };
}

export function securityHeadersMiddleware(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=(self)');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://server.arcgisonline.com",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join('; ')
  );
  next();
}

/**
 * Prevents Excel / LibreOffice CSV Formula Injection (DDE attacks) by prefixing
 * dangerous leading formula triggers (=, +, -, @, tab, CR) with a single quote.
 */
export function escapeCsvSafe(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Verifies Meta WhatsApp Business Cloud API `X-Hub-Signature-256: sha256=<hex>`
 * using constant-time HMAC-SHA256 comparison against the raw JSON body bytes.
 */
export function verifyHmacSha256Signature(rawBodyBuffer, signatureHeader, appSecret) {
  if (!appSecret) {
    // Only skip if no secret configured AND not in production lockout
    return { valid: !isProductionLockout(), skipped: !isProductionLockout(), reason: isProductionLockout() ? 'WHATSAPP_APP_SECRET required in production.' : 'Sandbox mode (no WHATSAPP_APP_SECRET set).' };
  }
  if (!signatureHeader || !String(signatureHeader).startsWith('sha256=')) {
    return { valid: false, skipped: false, reason: 'Missing or malformed X-Hub-Signature-256 header.' };
  }
  const providedHex = String(signatureHeader).slice(7).trim();
  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBodyBuffer || Buffer.alloc(0))
    .digest('hex');

  if (providedHex.length !== expectedHex.length) {
    return { valid: false, skipped: false, reason: 'Webhook HMAC signature length mismatch.' };
  }
  const match = crypto.timingSafeEqual(Buffer.from(providedHex, 'utf8'), Buffer.from(expectedHex, 'utf8'));
  return {
    valid: match,
    skipped: false,
    reason: match ? 'HMAC-SHA256 webhook signature verified.' : 'Invalid webhook HMAC-SHA256 signature.',
  };
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 120,
  keyPrefix = 'api',
  message = 'Too many requests. Please wait before trying again.',
}) {
  const store = new Map();

  const cleaner = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) store.delete(k);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  cleaner.unref?.();

  const middleware = (req, res, next) => {
    const ip =
      (req.headers['x-forwarded-for'] && String(req.headers['x-forwarded-for']).split(',')[0].trim()) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    let entry = store.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }
    entry.count += 1;

    const remaining = Math.max(0, maxRequests - entry.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > maxRequests) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: message,
        retry_after_seconds: retrySec,
      });
    }
    return next();
  };

  middleware.resetStore = () => store.clear();
  return middleware;
}
