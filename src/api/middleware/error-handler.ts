/**
 * Enhanced Error Handler
 * Centralized error handling with proper logging and response formatting
 */

import { FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '@utils/logger';
import { sendError } from '@utils/response';
import {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
} from '@utils/errors';
import { config } from '@config';

export function errorHandler(
  error: FastifyError | AppError | Error,
  request: FastifyRequest,
  reply: FastifyReply
): void {
  // Handle known application errors
  if (error instanceof AppError) {
    logger.warn(
      {
        err: error,
        code: error.code,
        statusCode: error.statusCode,
        url: request.url,
        method: request.method,
        requestId: request.id,
        user: (request as any).authenticatedUser?.email,
      },
      'Application error'
    );

    return sendError(
      reply,
      error.message,
      error.code,
      error.statusCode,
      error instanceof ValidationError ? error.details : undefined
    );
  }

  // Handle Fastify validation errors
  if (error.validation) {
    logger.warn(
      {
        err: error,
        validation: error.validation,
        url: request.url,
        method: request.method,
      },
      'Validation error'
    );

    const details = error.validation.reduce((acc, err) => {
      const path = err.instancePath || err.params?.missingProperty || 'unknown';
      acc[path] = err.message;
      return acc;
    }, {} as Record<string, string>);

    return sendError(reply, 'Validation failed', 'VALIDATION_ERROR', 400, details);
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    logger.warn(
      {
        err: error,
        url: request.url,
        method: request.method,
      },
      'JWT error'
    );

    return sendError(reply, 'Invalid or expired token', 'UNAUTHORIZED', 401);
  }

  // Handle unknown errors
  logger.error(
    {
      err: error,
      stack: error.stack,
      url: request.url,
      method: request.method,
      requestId: request.id,
      body: request.body,
      query: request.query,
    },
    'Unhandled error'
  );

  // Don't expose internal errors in production
  const message =
    config.env === 'production'
      ? 'An internal error occurred'
      : error.message || 'Internal server error';

  return sendError(reply, message, 'INTERNAL_ERROR', 500);
}

