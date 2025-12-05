/**
 * Metrics API Routes
 * Exposes Prometheus metrics endpoint
 */

import { FastifyInstance } from 'fastify';
import { register } from '@utils/metrics';

export async function metricsRoutes(fastify: FastifyInstance) {
  // Prometheus metrics endpoint
  fastify.get('/metrics', async (request, reply) => {
    reply.type('text/plain');
    return register.metrics();
  });

  // Health check endpoint
  fastify.get('/health', async (request, reply) => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  });
}

