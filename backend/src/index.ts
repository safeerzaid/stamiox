import express from 'express';
import cors from 'cors';
import { config } from './config';
import apiRoutes from './routes';
import './services/catalog.service'; // the public template API lists the admin-curated catalog
import { bootstrapAdmin } from './admin/bootstrap';
import { startBlogScheduler } from './admin/blogs.controller';
import { UPLOAD_DIR } from './admin/platform.controller';

const app = express();
app.disable('x-powered-by');

// Middleware
app.use(cors({
  origin: [config.frontendUrl, 'http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000'],
  credentials: true,
}));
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

// Error Handling
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// Start Server
bootstrapAdmin().catch((e) => console.error('Admin bootstrap failed:', e));
startBlogScheduler();
app.listen(config.port, () => {
  console.log(`=============================================`);
  console.log(`🚀 StampDraw Backend Server running on port ${config.port}`);
  console.log(`🌐 Health check: http://localhost:${config.port}/health`);
  console.log(`🎯 Free to use — exports limited per account`);
  console.log(`=============================================`);
});
