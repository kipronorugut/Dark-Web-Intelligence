/**
 * Metrics Middleware
 * Tracks HTTP request metrics for Prometheus
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import {
  httpRequestDuration,
  httpRequestTotal,
} from '@utils/metrics';

export async function metricsMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const start = Date.now();

  reply.addHook('onSend', async (request, reply) => {
    const duration = (Date.now() - start) / 1000;
    const route = (request as any).routerPath || request.url;
    const method = request.method;
    const status = reply.statusCode.toString();

    httpRequestDuration.observe({ method, route, status }, duration);
    httpRequestTotal.inc({ method, route, status });
  });
}

