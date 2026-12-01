import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { recordLoginEvent } from './auth/login-events';
import { db } from './services/db.service';
import { config } from './config';
import { auth } from './auth/auth';
import apiRoutes from './routes';
import './services/catalog.service'; // the public template API lists the admin-curated catalog
import { UPLOAD_DIR } from './admin/platform.controller';

/** The Express app (no listening) — used by index.ts and by the tests. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    cors({
      origin: [config.frontendUrl, 'http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000'],
      credentials: true,
    })
  );

  // Authentication (Better Auth). Mounted BEFORE the JSON body parser, which would otherwise
  // consume the request body (Better Auth docs, Express integration).
  // login activity: attempts refused for "too many tries" never reach the login hooks — record them here
  app.use('/api/auth/sign-in', (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode !== 429) return;
      recordLoginEvent({ result: 'rate_limited', method: req.path.startsWith('/email') ? 'email' : 'username', headers: req.headers, ipFallback: req.socket.remoteAddress }).catch(() => {});
    });
    next();
  });
  app.all('/api/auth/*', toNodeHandler(auth));

  // designs etc.: wait until it is known whether they are in db.json or PostgreSQL (start-up only)
  app.use((_req, _res, next) => {
    db.ready.then(() => next(), next);
  });
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Health check
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'StampDraw Backend API',
      timestamp: new Date().toISOString(),
      trialDurationDays: config.trialDurationDays,
    });
  });

  // Images uploaded from the admin dashboard (blog images, logos, previews) — validated raster images only
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '30d',
      immutable: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'");
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );

  // API Routes
  app.use('/api', apiRoutes);
  app.use('/api/v1', apiRoutes);

  // Error Handling (no internal details to the client)
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err instanceof Error ? err.message : 'unknown error');
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  });

  return app;
}
