import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { checkDbHealth, initDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initRedis, isRedisConnected } from './config/redis.js';
import { swaggerSpec } from './docs/swagger.js';
import {
  errorHandler,
  responseTimer,
  sanitizeInput,
  securityHeaders,
} from './middleware/security.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import metricsRoutes from './routes/metricsRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import userRoutes from './routes/userRoutes.js';

const app = express();

// Trust first proxy (helpful for accurate rate limiting behind reverse proxies)
app.set('trust proxy', 1);

// Response timing header (X-Response-Time)
app.use(responseTimer);

// Security headers (Helmet + CSP)
app.use(securityHeaders);

// CORS configuration exposing custom cache telemetry headers to the frontend
const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, true); // allow local dev previews cleanly
    },
    credentials: true,
    exposedHeaders: ['X-Cache', 'X-Cache-Key', 'X-Cache-TTL', 'X-Response-Time', 'RateLimit-Remaining', 'RateLimit-Limit'],
  })
);

// Body parsers with strict size limit
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// XSS input sanitization
app.use(sanitizeInput);

// Swagger / OpenAPI Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'FinTrack API Docs',
}));
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

// Root welcome route
app.get('/', (_req, res) => {
  res.json({
    name: 'FinTrack API',
    status: 'running',
    health: '/api/health',
    docs: '/api-docs',
  });
});

// Health endpoint
app.get('/api/health', async (_req, res) => {
  let dbOk = false;
  try {
    dbOk = await checkDbHealth();
  } catch {
    dbOk = false;
  }
  const redisOk = isRedisConnected();
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? 'ok' : 'degraded',
    services: {
      api: 'up',
      postgresql: dbOk ? 'connected' : 'disconnected',
      redis: redisOk ? 'connected' : 'disconnected',
    },
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/metrics', metricsRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use(errorHandler);

async function bootstrap() {
  try {
    await initDatabase();
  } catch (err) {
    console.warn(`[PostgreSQL] Startup schema check skipped (${err.message}). Make sure PostgreSQL is running.`);
  }
  // Connect Redis asynchronously so API starts immediately even if Redis is still warming up
  initRedis().catch(() => {});

  app.listen(env.port, () => {
    console.log(`\n🚀 FinTrack API running on http://localhost:${env.port}`);
    console.log(`📚 Swagger Docs: http://localhost:${env.port}/api-docs`);
    console.log(`❤️  Health Check: http://localhost:${env.port}/api/health\n`);
  });
}

bootstrap();

