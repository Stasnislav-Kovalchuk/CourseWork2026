import cors from 'cors';
import express, { type Express } from 'express';
import type { Container } from './container';
import { config } from './config';
import { errorHandler } from './api/http';
import { adminRoutes } from './api/routes/admin.routes';
import { appointmentRoutes } from './api/routes/appointments.routes';
import { authRoutes } from './api/routes/auth.routes';
import { cabinetRoutes } from './api/routes/cabinet.routes';
import { catalogRoutes } from './api/routes/catalog.routes';

/** Збирає Express-застосунок: REST API під /api. */
export function createApp(container: Container): Express {
  const app = express();
  app.use(cors({ origin: config.corsOrigins ?? '*' }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });
  app.use('/api/auth', authRoutes(container));
  app.use('/api', catalogRoutes(container));
  app.use('/api/appointments', appointmentRoutes(container));
  app.use('/api/me', cabinetRoutes(container));
  app.use('/api/admin', adminRoutes(container));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ресурс API не знайдено' } });
  });

  app.use(errorHandler);
  return app;
}
