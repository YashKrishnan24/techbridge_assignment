import helmet from 'helmet';

/**
 * Security headers via Helmet (protects against XSS, clickjacking, MIME sniffing).
 */
export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // needed for Swagger UI inline scripts
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
});

/**
 * Lightweight XSS sanitizer for string inputs in request bodies and queries.
 * Strips script tags, event handler attributes, and dangerous protocols.
 * Note: React auto-escapes on render and PostgreSQL uses parameterized queries ($1, $2).
 */
function sanitizeString(value) {
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

function sanitizeValue(value) {
  if (typeof value === 'string') return sanitizeString(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      // Do not alter password fields so users can use special characters freely
      if (k.toLowerCase().includes('password')) {
        clean[k] = v;
      } else {
        clean[k] = sanitizeValue(v);
      }
    }
    return clean;
  }
  return value;
}

export function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  next();
}

export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON payload.' });
  }
  // PostgreSQL error codes
  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid input identifier or format.' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Resource already exists.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced resource does not exist.' });
  }

  console.error('[Server Error]', err);
  return res.status(err.status || 500).json({
    error: err.status ? err.message : 'Internal server error.',
  });
}

export function responseTimer(req, res, next) {
  const start = performance.now();
  const originalEnd = res.end;
  res.end = function (...args) {
    if (!res.headersSent) {
      const elapsed = performance.now() - start;
      res.setHeader('X-Response-Time', `${elapsed.toFixed(2)}ms`);
    }
    return originalEnd.apply(this, args);
  };
  next();
}

