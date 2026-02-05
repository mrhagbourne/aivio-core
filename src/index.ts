// Load environment variables FIRST - before any other imports
import dotenv from 'dotenv';
dotenv.config();

import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { initializeFirebase } from './config/firebase';
import { swaggerSpec } from './config/swagger';
import coreRoutes from './api/v1';

// Initialize Firebase (only if credentials are configured)
if (process.env['FIREBASE_PROJECT_ID']) {
  try {
    initializeFirebase();
    logger.info('Firebase initialized successfully');
  } catch (error) {
    logger.warn('Firebase not initialized - credentials may be missing', { error });
  }
}

const app: Express = express();
const PORT = process.env['PORT'] || 3000;

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env['ALLOWED_ORIGINS']?.split(',') || '*',
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Documentation (Swagger UI)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Aivio Core API Documentation',
  customCss: '.swagger-ui .topbar { display: none }',
}));

// Health check endpoint
/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Health check endpoint
 *     description: Returns the current health status of the API
 *     responses:
 *       200:
 *         description: API is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: healthy
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 version:
 *                   type: string
 *                   example: 0.1.0-alpha
 */
app.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env['npm_package_version'] || '0.1.0-alpha',
  });
});

// Mount API routes
app.use('/core/v1', coreRoutes);

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
if (process.env['NODE_ENV'] !== 'test') {
  app.listen(PORT, () => {
    logger.info(`🚀 Aivio Core API server started on port ${PORT}`);
    logger.info(`📊 Environment: ${process.env['NODE_ENV'] || 'development'}`);
  });
}

export default app;
