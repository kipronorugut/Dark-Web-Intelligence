/**
 * Request/Response Logging Middleware
 * Logs all API requests and responses for monitoring and debugging
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '@utils/logger';
import { config } from '@config';

export async function requestLogging(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const startTime = Date.now();

  // Log request
  if (config.env === 'development') {
    logger.info(
      {
        method: request.method,
        url: request.url,
        headers: {
          'user-agent': request.headers['user-agent'],
          'content-type': request.headers['content-type'],
        },
        query: request.query,
        ip: request.ip,
        requestId: request.id,
      },
      'Incoming request'
    );
  }

  // Log response when finished
  reply.addHook('onSend', async (request, reply, payload) => {
    const duration = Date.now() - startTime;

    const logData = {
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      duration: `${duration}ms`,
      requestId: request.id,
      user: (request as any).authenticatedUser?.email,
    };

    if (reply.statusCode >= 500) {
      logger.error(logData, 'Request failed');
    } else if (reply.statusCode >= 400) {
      logger.warn(logData, 'Request error');
    } else if (config.env === 'development') {
      logger.info(logData, 'Request completed');
    }

    return payload;
  });
}

