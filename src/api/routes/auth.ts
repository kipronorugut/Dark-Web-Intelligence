/**
 * Authentication Routes
 * Login, token generation, user management
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '@utils/logger';
import { config } from '@config';
import { validate, loginSchema, createTokenSchema } from '@utils/validation';
import { sendSuccess, sendError } from '@utils/response';
import { AuthenticationError, ValidationError, AuthorizationError } from '@utils/errors';
import { isValidApiKeyFormat } from '@utils/security';
import { requireAuth } from '../middleware/auth';

export async function authRoutes(fastify: FastifyInstance) {
  // Login endpoint (for API key or basic auth)
  fastify.post(
    '/login',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Validate request body
        const body = validate(loginSchema, request.body);
        const { email, password, api_key } = body;

        // In production, validate against user database
        // For MVP, accept API key from config or env
        const validApiKey = process.env.API_KEY || config.api.jwtSecret;
        
        if (api_key) {
          // Validate API key format (skip in development for flexibility)
          if (config.env !== 'development' && !isValidApiKeyFormat(api_key)) {
            logger.warn({ email }, 'Invalid API key format');
            throw new AuthenticationError('Invalid API key format');
          }

          if (api_key === validApiKey) {
            const token = fastify.jwt.sign({
              email,
              role: 'analyst', // Default role
              sub: email,
            });

            logger.info({ email }, 'API key authentication successful');
            
            return sendSuccess(reply, {
              token,
              expires_in: config.api.jwtExpiry,
              user: {
                email,
                role: 'analyst',
              },
            });
          } else {
            logger.warn({ email }, 'Invalid API key');
            throw new AuthenticationError('Invalid API key');
          }
        }

        // Basic email/password (for development)
        // In dev mode, accept any password (even empty) for flexibility
        if (config.env === 'development') {
          // Accept any password in development mode
          const token = fastify.jwt.sign({
            email,
            role: 'analyst',
            sub: email,
          });

          logger.info({ email }, 'Password authentication successful (dev mode)');

          return sendSuccess(reply, {
            token,
            expires_in: config.api.jwtExpiry,
            user: {
              email,
              role: 'analyst',
            },
          });
        }

        // In production, password is required
        if (!password || password.trim().length === 0) {
          throw new AuthenticationError('Password is required');
        }

        // In production, hash and verify password against database
        // For now, throw error as production auth is not implemented
        logger.warn({ email }, 'Password auth not implemented for production');
        throw new AuthenticationError('Password authentication not available in production');
      } catch (error) {
        if (error instanceof AuthenticationError || error instanceof ValidationError) {
          throw error;
        }
        logger.error({ err: error }, 'Login error');
        throw new AuthenticationError('Authentication failed');
      }
    }
  );

  // Create token (admin only - for generating API tokens)
  fastify.post(
    '/tokens',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Check if user is admin
        const user = (request as any).authenticatedUser;
        if (!user || user.role !== 'admin') {
          throw new AuthorizationError('Admin role required');
        }

        // Validate request body
        const body = validate(createTokenSchema, request.body);
        const { email, role = 'viewer', org_id } = body;

        const token = fastify.jwt.sign({
          email,
          role,
          org_id,
          sub: email,
        });

        logger.info({ email, role, createdBy: user.email }, 'Token created');

        return sendSuccess(
          reply,
          {
            token,
            expires_in: config.api.jwtExpiry,
            user: {
              email,
              role,
              org_id,
            },
          },
          201
        );
      } catch (error) {
        if (error instanceof ValidationError || error instanceof AuthorizationError) {
          throw error;
        }
        logger.error({ err: error }, 'Token creation error');
        throw error;
      }
    }
  );

  // Verify token
  fastify.get(
    '/verify',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        await request.jwtVerify();
        const payload = request.user as any;
        
        return sendSuccess(reply, {
          valid: true,
          user: {
            email: payload.email,
            role: payload.role,
            org_id: payload.org_id,
          },
        });
      } catch (error) {
        return sendError(reply, 'Invalid token', 'UNAUTHORIZED', 401);
      }
    }
  );
}

