import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { config } from './config/index.js';
import { pingDatabase } from './repositories/prisma/client.js';
import { v1Router } from './routes/index.js';
import { authRouter } from './routes/authRoutes.js';

export const app = express();

// Trust reverse proxies (Vite dev proxy, Cloudflare tunnel)
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === config.frontendUrl) {
        callback(null, true);
        return;
      }
      if (
        !config.isProduction &&
        (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1'))
      ) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(cookieParser(config.sessionSecret));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Local disk uploads fallback (development only when STORAGE_DRIVER=local)
if (config.storageDriver === 'local') {
  const uploadsDir = path.join(process.cwd(), 'uploads');
  app.use('/uploads', express.static(uploadsDir));
}

// Request logging in development
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  }
  next();
});

// Root & Health Checks
app.get('/', (_req, res) => {
  res.json({ message: 'AquaGo Backend API Server v1.0', health: '/health', api: '/api/v1' });
});
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
});
app.get('/health/ready', async (_req, res) => {
  try {
    await pingDatabase();
    res.json({ status: 'ready', db: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'not_ready', db: 'unavailable', timestamp: new Date().toISOString() });
  }
});

// Mount OAuth & Auth at /auth (for /auth/google/callback) and /api/v1
app.use('/auth', authRouter);
app.use('/api/v1', v1Router);

// 404 handler for unhandled API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Centralized error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: `File upload error: ${err.message}` });
  }
  console.error('Unhandled server error:', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {}),
  });
});
