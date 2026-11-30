import express, { type Express } from 'express';
import cors from 'cors';
import { createApiRouter } from './routes/api.ts';

export function createExpressApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Explicit origin allowlist for CORS (never wildcard '*' on authenticated endpoints)
  const rawAllowed = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (process.env.APP_URL) {
    rawAllowed.push(process.env.APP_URL.trim());
  }
  if (process.env.VERCEL_URL) {
    rawAllowed.push(`https://${process.env.VERCEL_URL.trim()}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    rawAllowed.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  const allowedOrigins = new Set(rawAllowed);

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers.host;
      const isSameOrigin =
        Boolean(origin && host) && (origin === `http://${host}` || origin === `https://${host}`);
      const isAllowed =
        !origin ||
        isSameOrigin ||
        allowedOrigins.has(origin) ||
        origin.endsWith('.run.app') ||
        origin.endsWith('.vercel.app');

      if (isAllowed) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
        });
        return;
      }

      callback(new Error('Origin not allowed by CORS policy'));
    }),
  );

  // Defensive HTTP security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // In-memory sliding-window rate limiter for API protection
  function createRateLimiter(windowMs: number, maxRequests: number) {
    const hits = new Map<string, number[]>();
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
      const now = Date.now();
      const cutoff = now - windowMs;
      const recent = (hits.get(key) || []).filter((t) => t > cutoff);
      if (recent.length >= maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please slow down and try again shortly.',
          },
        });
        return;
      }
      recent.push(now);
      hits.set(key, recent);
      next();
    };
  }

  app.use('/api/voice/command', createRateLimiter(60_000, 30));
  app.use('/api/auth/demo', createRateLimiter(60_000, 20));
  app.use('/api', createRateLimiter(60_000, 120));

  app.use(express.json({ limit: '1mb' }));

  // Mount REST API before frontend static/Vite middleware
  app.use('/api', createApiRouter());

  return app;
}
