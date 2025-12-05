/**
 * REST API Gateway
 * Fastify-based API server with auth and RBAC
 */

import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { config } from '@config';
import { logger } from '@utils/logger';
import { healthCheck as dbHealthCheck } from '@db/client';
import { healthCheck as dataLakeHealthCheck } from '@utils/data-lake';
import { orgRoutes } from './routes/orgs';
import { indicatorRoutes } from './routes/indicators';
import { exposureRoutes } from './routes/exposure';
import { authRoutes } from './routes/auth';
import { metricsRoutes } from './routes/metrics';
import { requireAuth, requireRole, optionalAuth } from './middleware/auth';
import { requestLogging } from './middleware/logging';
import { metricsMiddleware } from './middleware/metrics';
import { errorHandler } from './middleware/error-handler';

export async function createAPIServer(): Promise<FastifyInstance> {
  const server = Fastify({
    logger: config.env === 'development',
    requestIdLogLabel: 'reqId',
    disableRequestLogging: false,
  });

  // CORS - improved security
  await server.register(cors, {
    origin: (origin, cb) => {
      // In development, allow all origins
      if (config.env === 'development') {
        cb(null, true);
        return;
      }

      // In production, validate against allowed origins
      const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
      if (!origin || allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        logger.warn({ origin }, 'CORS blocked origin');
        cb(new Error('Not allowed by CORS'), false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // JWT Auth
  await server.register(jwt, {
    secret: config.api.jwtSecret,
  });

  // Rate limiting
  await server.register(rateLimit, {
    max: config.api.rateLimitMax,
    timeWindow: config.api.rateLimitWindow,
  });

  // Health check
  server.get('/health', async (request: FastifyRequest, reply: FastifyReply) => {
    const dbHealthy = await dbHealthCheck();
    const dataLakeHealthy = await dataLakeHealthCheck();

    const healthy = dbHealthy && dataLakeHealthy;

    return reply.status(healthy ? 200 : 503).send({
      status: healthy ? 'healthy' : 'unhealthy',
      services: {
        database: dbHealthy ? 'up' : 'down',
        dataLake: dataLakeHealthy ? 'up' : 'down',
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Metrics routes (public, no auth required)
  await server.register(metricsRoutes, { prefix: '/metrics' });

  // Auth routes (public)
  await server.register(authRoutes, { prefix: '/api/v1/auth' });

  // Request logging middleware
  server.addHook('onRequest', requestLogging);

  // Metrics middleware
  server.addHook('onRequest', metricsMiddleware);

  // Protected API routes
  await server.register(async (fastify) => {
    // Apply optional auth to all routes (some may be public)
    fastify.addHook('onRequest', optionalAuth);
    
    await fastify.register(orgRoutes, { prefix: '/api/v1/orgs' });
    await fastify.register(indicatorRoutes, { prefix: '/api/v1/indicators' });
    await fastify.register(exposureRoutes, { prefix: '/api/v1/exposure' });
    
    // Import webhook routes dynamically to avoid circular dependency
    const { webhookRoutes } = await import('./routes/webhooks');
    await fastify.register(webhookRoutes, { prefix: '/api/v1/webhooks' });
    
    // Import export routes
    const { exportRoutes } = await import('./routes/export');
    await fastify.register(exportRoutes, { prefix: '/api/v1/export' });
  });

  // Enhanced error handler
  server.setErrorHandler(errorHandler);

  return server;
}

export async function startAPIServer(): Promise<void> {
  const server = await createAPIServer();

  try {
    await server.listen({
      port: config.api.port,
      host: config.api.host,
    });

    logger.info(
      { port: config.api.port, host: config.api.host },
      'API server started'
    );
  } catch (error) {
    logger.error({ err: error }, 'Failed to start API server');
    process.exit(1);
  }
}


