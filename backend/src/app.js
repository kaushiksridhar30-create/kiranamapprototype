import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import customerRoutes from './routes/customer.js';
import storeRoutes from './routes/store.js';
import agentRoutes from './routes/agent.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'kiranamap-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/customer', customerRoutes);
  app.use('/api/store', storeRoutes);
  app.use('/api/agent', agentRoutes);

  return app;
}
