import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import config from './config.js';
import { query } from './db/pool.js';
import { isRedis } from './services/cacheService.js';
import { UPLOAD_DIR } from './services/uploadService.js';
import { requireAuth } from './middleware/authMiddleware.js';
import { publicLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import adminRestaurantRoutes from './routes/adminRestaurant.js';
import adminMenuRoutes from './routes/adminMenu.js';
import adminCrossSellRoutes from './routes/adminCrossSell.js';
import adminDashboardRoutes from './routes/adminDashboard.js';
import publicMenuRoutes from './routes/publicMenu.js';
import eventRoutes from './routes/events.js';
import platformRoutes from './routes/platform.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Railway/Render sit behind one proxy (correct client IP for rate limits)
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigins, exposedHeaders: ['X-Menu-Url'], maxAge: 600 }));
  app.use(express.json({ limit: '100kb' }));

  async function health(req, res) {
    let db = 'ok';
    try {
      await query('SELECT 1');
    } catch {
      db = 'down';
    }
    res.status(db === 'ok' ? 200 : 503).json({ status: db === 'ok' ? 'ok' : 'degraded', db, cache: isRedis() ? 'redis' : 'memory' });
  }
  app.get('/health', health);

  // Local-disk uploads (development only; production uses Supabase Storage/Cloudinary).
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));

  const api = express.Router();
  api.get('/health', health);

  // Admin first, so "admin" is never treated as a restaurant slug.
  const admin = express.Router();
  admin.use(authRoutes); // /login and /register are public; the rest check the token themselves
  admin.use(requireAuth);
  admin.use(adminRestaurantRoutes);
  admin.use(adminMenuRoutes);
  admin.use(adminCrossSellRoutes);
  admin.use(adminDashboardRoutes);
  api.use('/admin', admin);
  api.use('/platform', platformRoutes);

  // Public customer menu: /api/v1/:slug/...
  api.use('/:slug', publicLimiter, publicMenuRoutes, eventRoutes);

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
