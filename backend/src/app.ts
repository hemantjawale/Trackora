import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { checkDatabaseConnection } from './config/db';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { appCache } from './utils/cache';
import { adminRouter } from './modules/admin/admin.routes';
import { agentRouter } from './modules/agents/agents.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { authRouter } from './modules/auth/auth.routes';
import { hubRouter } from './modules/hubs/hubs.routes';
import { shipmentRouter } from './modules/shipments/shipments.routes';
import { trackingRouter } from './modules/tracking/tracking.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) =>
    origin.trim().replace(/\/$/, ''),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(normalized) ||
          (env.NODE_ENV === 'development' && normalized.startsWith('http://localhost:'))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later.',
        },
      },
    }),
  );

  app.use(
    pinoHttp({
      level: env.NODE_ENV === 'test' ? 'silent' : 'info',
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', async (_req, res) => {
    const dbConnected = await checkDatabaseConnection();
    res.status(200).json({
      success: true,
      data: {
        service: 'trackora-backend',
        status: 'ok',
        database: dbConnected ? 'connected' : 'disconnected',
        cache: appCache.getBackendName(),
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/uploads/pod', express.static(path.resolve(process.cwd(), 'uploads', 'pod')));

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/hubs', hubRouter);
  app.use('/api/agents', agentRouter);
  app.use('/api/shipments', shipmentRouter);
  app.use('/api/track', trackingRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/ai', aiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
