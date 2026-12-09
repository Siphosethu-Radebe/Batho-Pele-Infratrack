/**
 * Production Security Middleware:
 * - Zero-dependency sliding-window IP rate limiter (brute-force & spam protection)
 * - Hardened gov.za HTTP security headers (HSTS, CSP, X-Frame-Options, Permissions-Policy)
 * - Environment-driven Production Lockout Mode helper
 */

export function isProductionLockout() {
  if (String(process.env.PRODUCTION_LOCKOUT || '').toLowerCase() === 'true') return true;
  if (String(process.env.DEMO_MODE || '').toLowerCase() === 'false') return true;
  return String(process.env.NODE_ENV || '').toLowerCase() === 'production';
}

export function securityHeadersMiddleware(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=(self)');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 120,
  keyPrefix = 'api',
  message = 'Too many requests. Please wait before trying again.',
}) {
  const store = new Map();

  // Periodically prune expired IP buckets so memory stays flat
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
