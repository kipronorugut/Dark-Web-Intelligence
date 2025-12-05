/**
 * Authentication Middleware
 * JWT-based authentication and authorization
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '@utils/logger';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'admin' | 'analyst' | 'viewer';
  org_id?: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    authenticatedUser?: AuthenticatedUser;
  }
}

/**
 * Require authentication
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
    const payload = request.user as any;
    
    // Attach user to request
    request.authenticatedUser = {
      id: payload.id || payload.sub,
      email: payload.email,
      role: payload.role || 'viewer',
      org_id: payload.org_id,
    };
  } catch (error) {
    logger.warn({ err: error, url: request.url }, 'Authentication failed');
    reply.status(401).send({
      error: {
        message: 'Authentication required',
        code: 'UNAUTHORIZED',
      },
    });
    throw new Error('Unauthorized');
  }
}

/**
 * Require specific role
 */
export function requireRole(...allowedRoles: string[]): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await requireAuth(request, reply);
    
    if (!request.authenticatedUser) {
      reply.status(401).send({ error: { message: 'Unauthorized' } });
      return;
    }
    
    if (!allowedRoles.includes(request.authenticatedUser.role)) {
      logger.warn(
        { user: request.authenticatedUser, required: allowedRoles, url: request.url },
        'Insufficient permissions'
      );
      reply.status(403).send({
        error: {
          message: 'Insufficient permissions',
          code: 'FORBIDDEN',
        },
      });
      throw new Error('Forbidden');
    }
  };
}

/**
 * Optional authentication (doesn't fail if no token)
 */
export async function optionalAuth(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
    const payload = request.user as any;
    request.authenticatedUser = {
      id: payload.id || payload.sub,
      email: payload.email,
      role: payload.role || 'viewer',
      org_id: payload.org_id,
    };
  } catch (error) {
    // Optional auth - just continue without user
    request.authenticatedUser = undefined;
  }
}

