/**
 * Validation Middleware
 * Validates request data using Zod schemas
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import { ZodSchema, ZodError } from 'zod';
import { logger } from '@utils/logger';

/**
 * Validate request data with Zod schema
 */
export function validateRequest<T>(schema: ZodSchema<T>) {
  return async (
    request: FastifyRequest<{ Body?: any; Querystring?: any; Params?: any }>,
    reply: FastifyReply
  ): Promise<void> => {
    try {
      // Combine body, query, and params for validation
      const data = {
        ...(request.body || {}),
        ...(request.query || {}),
        ...(request.params || {}),
      };

      // Validate
      const validated = schema.parse(data);

      // Replace request data with validated data
      if (request.body) {
        (request as any).body = validated;
      }
      if (request.query) {
        (request as any).query = validated;
      }
      if (request.params) {
        (request as any).params = validated;
      }
    } catch (error) {
      if (error instanceof ZodError) {
        logger.warn(
          {
            errors: error.errors,
            path: request.url,
            method: request.method,
          },
          'Validation failed'
        );

        reply.status(400).send({
          error: {
            message: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: error.errors.map((err) => ({
              path: err.path.join('.'),
              message: err.message,
              code: err.code,
            })),
          },
        });
        return;
      }

      // Re-throw non-validation errors
      throw error;
    }
  };
}

/**
 * Async validation helper
 */
export async function validateAsync<T>(schema: ZodSchema<T>, data: unknown): Promise<T> {
  return schema.parseAsync(data);
}

