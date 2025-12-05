/**
 * Organization API Routes
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '@db/client';
import { logger } from '@utils/logger';
import { requireAuth, requireRole } from '../middleware/auth';
import type { Organization } from '@types';
import { validate, createOrgSchema, updateOrgSchema, orgParamsSchema } from '@utils/validation';
import { sendSuccess, sendPaginated } from '@utils/response';
import { NotFoundError, ConflictError, ValidationError } from '@utils/errors';

interface OrgParams {
  id: string;
}

interface CreateOrgBody {
  name: string;
  legal_name?: string;
  primary_domain?: string;
  domains?: string[];
  sector?: string;
  country_code?: string;
  external_ref?: string;
}

export async function orgRoutes(fastify: FastifyInstance) {
  // Get all organizations
  fastify.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const page = parseInt((request.query as any)?.page || '1', 10);
      const limit = Math.min(parseInt((request.query as any)?.limit || '50', 10), 100);
      const offset = (page - 1) * limit;

      // Get total count
      const countResult = await query<{ count: string }>(
        `SELECT COUNT(*) as count FROM organizations WHERE is_active = TRUE`
      );
      const total = parseInt(countResult.rows[0].count, 10);

      // Get paginated results
      const result = await query<Organization>(
        `SELECT * FROM organizations WHERE is_active = TRUE ORDER BY name LIMIT $1 OFFSET $2`,
        [limit, offset]
      );

      return sendPaginated(reply, result.rows, page, limit, total);
    } catch (error) {
      logger.error({ err: error }, 'Error fetching organizations');
      throw error;
    }
  });

  // Get organization by ID
  fastify.get(
    '/:id',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const params = validate(orgParamsSchema, request.params);
        const { id } = params;

        const result = await query<Organization>(
          `SELECT * FROM organizations WHERE id = $1`,
          [id]
        );

        if (result.rows.length === 0) {
          throw new NotFoundError('Organization');
        }

        return sendSuccess(reply, result.rows[0]);
      } catch (error) {
        if (error instanceof NotFoundError || error instanceof ValidationError) {
          throw error;
        }
        logger.error({ err: error }, 'Error fetching organization');
        throw error;
      }
    }
  );

  // Create organization (requires auth)
  fastify.post(
    '/',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = validate(createOrgSchema, request.body);

        // Check if organization with same name or domain already exists
        if (body.primary_domain) {
          const existing = await query<Organization>(
            `SELECT id FROM organizations WHERE primary_domain = $1 AND is_active = TRUE`,
            [body.primary_domain]
          );
          if (existing.rows.length > 0) {
            throw new ConflictError('Organization with this domain already exists');
          }
        }

        const result = await query<Organization>(
          `INSERT INTO organizations (
            name, legal_name, primary_domain, domains, sector, country_code, external_ref
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING *`,
          [
            body.name,
            body.legal_name || null,
            body.primary_domain || null,
            body.domains || [],
            body.sector || null,
            body.country_code || null,
            body.external_ref || null,
          ]
        );

        logger.info({ orgId: result.rows[0].id, name: body.name }, 'Organization created');

        return sendSuccess(reply, result.rows[0], 201);
      } catch (error) {
        if (
          error instanceof ValidationError ||
          error instanceof ConflictError
        ) {
          throw error;
        }
        logger.error({ err: error }, 'Error creating organization');
        throw error;
      }
    }
  );

  // Update organization (requires auth)
  fastify.put(
    '/:id',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const params = validate(orgParamsSchema, request.params);
        const updates = validate(updateOrgSchema, request.body);
        const { id } = params;

        const fields: string[] = [];
        const values: unknown[] = [];
        let paramIndex = 1;

        if (updates.name) {
          fields.push(`name = $${paramIndex++}`);
          values.push(updates.name);
        }
        if (updates.legal_name !== undefined) {
          fields.push(`legal_name = $${paramIndex++}`);
          values.push(updates.legal_name);
        }
        if (updates.primary_domain) {
          fields.push(`primary_domain = $${paramIndex++}`);
          values.push(updates.primary_domain);
        }
        if (updates.domains) {
          fields.push(`domains = $${paramIndex++}`);
          values.push(updates.domains);
        }
        if (updates.sector) {
          fields.push(`sector = $${paramIndex++}`);
          values.push(updates.sector);
        }
        if (updates.country_code) {
          fields.push(`country_code = $${paramIndex++}`);
          values.push(updates.country_code);
        }

        values.push(id);
        const setClause = fields.join(', ');

        const result = await query<Organization>(
          `UPDATE organizations SET ${setClause}, updated_at = NOW()
           WHERE id = $${paramIndex}
           RETURNING *`,
          values
        );

        if (result.rows.length === 0) {
          throw new NotFoundError('Organization');
        }

        logger.info({ orgId: id }, 'Organization updated');

        return sendSuccess(reply, result.rows[0]);
      } catch (error) {
        if (
          error instanceof ValidationError ||
          error instanceof NotFoundError
        ) {
          throw error;
        }
        logger.error({ err: error }, 'Error updating organization');
        throw error;
      }
    }
  );

  // Delete organization (soft delete) - requires admin
  fastify.delete(
    '/:id',
    { preHandler: [requireRole('admin')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const params = validate(orgParamsSchema, request.params);
        const { id } = params;

        const result = await query<Organization>(
          `UPDATE organizations SET is_active = FALSE, updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [id]
        );

        if (result.rows.length === 0) {
          throw new NotFoundError('Organization');
        }

        logger.info({ orgId: id }, 'Organization deactivated');

        return sendSuccess(reply, {
          message: 'Organization deactivated',
          org: result.rows[0],
        });
      } catch (error) {
        if (error instanceof ValidationError || error instanceof NotFoundError) {
          throw error;
        }
        logger.error({ err: error }, 'Error deactivating organization');
        throw error;
      }
    }
  );
}


