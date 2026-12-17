/**
 * Lightweight sliding-window in-memory rate limiter for Express routes.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 50,
  message = 'Too many requests. Please try again later.',
  skip = null,
} = {}) {
  const hits = new Map();

  // Periodically prune expired entries to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, recent);
      }
    }
  }, Math.min(windowMs, 60 * 1000));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    if (typeof skip === 'function' && skip(req)) {
      return next();
    }

    const now = Date.now();
    const cutoff = now - windowMs;
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const existing = hits.get(key) || [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= max) {
      const retryAfterSecs = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfterSecs));
      res.set('RateLimit-Limit', String(max));
      res.set('RateLimit-Remaining', '0');

      return res.status(429).json({
        success: false,
        message,
      });
    }

    recent.push(now);
    hits.set(key, recent);

    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - recent.length)));

    return next();
  };
}

module.exports = { createRateLimiter };
