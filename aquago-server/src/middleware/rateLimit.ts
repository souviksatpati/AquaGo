// ═══════════════════════════════════════════
//  AquaGo – Rate Limiting Middleware
// ═══════════════════════════════════════════

import type { Request, Response, NextFunction } from 'express';

interface RateLimitOptions {
  windowMs: number; // Duration of window in ms
  max: number;      // Max allowed requests in window
  message: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const requests = new Map<string, { count: number; resetTime: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    // Disable rate limiting during automated test runs
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown-ip';
    const now = Date.now();
    const entry = requests.get(ip);

    if (!entry || now > entry.resetTime) {
      requests.set(ip, {
        count: 1,
        resetTime: now + options.windowMs,
      });
      return next();
    }

    if (entry.count >= options.max) {
      const retryAfterSeconds = Math.ceil((entry.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      res.status(429).json({
        error: options.message,
        retryAfter: retryAfterSeconds,
      });
      return;
    }

    entry.count++;
    next();
  };
}

export const loginRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'Too many login attempts. Please try again in 1 minute.',
});

export const orderRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  message: 'Order creation rate limit exceeded. Please wait a moment before creating more orders.',
});
