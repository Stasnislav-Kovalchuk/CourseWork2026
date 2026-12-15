import cors from 'cors';
import express, { type Express } from 'express';
import type { Container } from './container';
import { errorHandler } from './api/http';

/** Збирає Express-застосунок: REST API під /api. */
export function createApp(container: Container): Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ресурс API не знайдено' } });
  });

  app.use(errorHandler);
  return app;
}
