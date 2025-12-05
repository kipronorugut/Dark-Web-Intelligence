/**
 * API Response Utilities
 * Consistent response formatting across all endpoints
 */

import { FastifyReply } from 'fastify';
import { logger } from './logger';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
    [key: string]: any;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    timestamp: string;
    requestId?: string;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  };
}

/**
 * Send success response
 */
export function sendSuccess<T>(
  reply: FastifyReply,
  data: T,
  statusCode: number = 200,
  meta?: Record<string, any>
): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: reply.request.id,
      ...meta,
    },
  };

  if (process.env.NODE_ENV === 'development') {
    logger.debug({ response, statusCode }, 'Sending success response');
  }

  reply.status(statusCode).send(response);
}

/**
 * Send error response
 */
export function sendError(
  reply: FastifyReply,
  message: string,
  code: string = 'INTERNAL_ERROR',
  statusCode: number = 500,
  details?: any
): void {
  const response: ApiResponse = {
    success: false,
    error: {
      message,
      code,
      ...(details && { details }),
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: reply.request.id,
    },
  };

  if (process.env.NODE_ENV === 'development') {
    logger.debug({ response, statusCode }, 'Sending error response');
  }

  reply.status(statusCode).send(response);
}

/**
 * Send paginated response
 */
export function sendPaginated<T>(
  reply: FastifyReply,
  data: T[],
  page: number,
  limit: number,
  total: number,
  meta?: Record<string, any>
): void {
  const totalPages = Math.ceil(total / limit);
  const response: PaginatedResponse<T> = {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: reply.request.id,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      ...meta,
    },
  };

  if (process.env.NODE_ENV === 'development') {
    logger.debug({ response }, 'Sending paginated response');
  }

  reply.send(response);
}

