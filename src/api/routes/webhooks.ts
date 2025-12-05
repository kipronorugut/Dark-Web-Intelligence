/**
 * Webhooks API Routes
 * Manage webhook configurations
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '@db/client';
import { logger } from '@utils/logger';
import { requireAuth, requireRole } from '@api/middleware/auth';
import { validateRequest } from '@api/middleware/validation';
import { CreateWebhookSchema, UpdateWebhookSchema, UUIDSchema } from '@utils/validation-schemas';
import { triggerWebhook, testWebhook } from '@services/webhooks/service';

export async function webhookRoutes(fastify: FastifyInstance) {
  // Create webhook
  fastify.post(
    '/',
    {
      preHandler: [requireAuth, requireRole('admin', 'analyst')],
      preValidation: [validateRequest(CreateWebhookSchema)],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = (request as any).user;
      const validated = request.body as any;

      const result = await query<{ id: string }>(
        `INSERT INTO webhooks (
          org_id, name, url, secret, events, headers, 
          is_active, retry_count, timeout_seconds
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id`,
        [
          validated.org_id || null,
          validated.name,
          validated.url,
          validated.secret || null,
          validated.events,
          JSON.stringify(validated.headers || {}),
          validated.is_active !== undefined ? validated.is_active : true,
          validated.retry_count || 3,
          validated.timeout_seconds || 10,
        ]
      );

      logger.info({ webhookId: result.rows[0].id, userId: user.email }, 'Webhook created');

      return reply.status(201).send({
        id: result.rows[0].id,
        message: 'Webhook created successfully',
      });
    }
  );

  // List webhooks
  fastify.get(
    '/',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = (request as any).user;
      const { org_id } = request.query as any;

      let conditions = [];
      let params: any[] = [];
      let paramIndex = 1;

      // Non-admins can only see their org's webhooks
      if (user.role !== 'admin') {
        // Get user's organization (simplified - in production, get from user record)
        conditions.push(`(org_id IS NULL OR org_id = $${paramIndex})`);
        params.push(org_id);
        paramIndex++;
      } else if (org_id) {
        conditions.push(`org_id = $${paramIndex}`);
        params.push(org_id);
        paramIndex++;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await query(
        `SELECT 
          id, org_id, name, url, events, is_active, 
          retry_count, timeout_seconds, created_at, updated_at
         FROM webhooks
         ${whereClause}
         ORDER BY created_at DESC`,
        params
      );

      return reply.send({
        webhooks: result.rows,
        total: result.rows.length,
      });
    }
  );

  // Get webhook by ID
  fastify.get(
    '/:id',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };
      const user = (request as any).user;

      const result = await query(
        `SELECT 
          id, org_id, name, url, events, headers, is_active,
          retry_count, timeout_seconds, created_at, updated_at
         FROM webhooks
         WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return reply.status(404).send({ error: 'Webhook not found' });
      }

      const webhook = result.rows[0];
      // Don't expose secret in response
      delete webhook.secret;

      return reply.send(webhook);
    }
  );

  // Update webhook
  fastify.put(
    '/:id',
    {
      preHandler: [requireAuth, requireRole('admin', 'analyst')],
      preValidation: [validateRequest(UpdateWebhookSchema)],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };
      const validated = request.body as any;

      const updates: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (validated.name) {
        updates.push(`name = $${paramIndex}`);
        params.push(validated.name);
        paramIndex++;
      }
      if (validated.url) {
        updates.push(`url = $${paramIndex}`);
        params.push(validated.url);
        paramIndex++;
      }
      if (validated.secret !== undefined) {
        updates.push(`secret = $${paramIndex}`);
        params.push(validated.secret || null);
        paramIndex++;
      }
      if (validated.events) {
        updates.push(`events = $${paramIndex}`);
        params.push(validated.events);
        paramIndex++;
      }
      if (validated.headers) {
        updates.push(`headers = $${paramIndex}`);
        params.push(JSON.stringify(validated.headers));
        paramIndex++;
      }
      if (validated.is_active !== undefined) {
        updates.push(`is_active = $${paramIndex}`);
        params.push(validated.is_active);
        paramIndex++;
      }
      if (validated.retry_count !== undefined) {
        updates.push(`retry_count = $${paramIndex}`);
        params.push(validated.retry_count);
        paramIndex++;
      }
      if (validated.timeout_seconds !== undefined) {
        updates.push(`timeout_seconds = $${paramIndex}`);
        params.push(validated.timeout_seconds);
        paramIndex++;
      }

      if (updates.length === 0) {
        return reply.status(400).send({ error: 'No fields to update' });
      }

      updates.push(`updated_at = NOW()`);
      params.push(id);

      const result = await query(
        `UPDATE webhooks 
         SET ${updates.join(', ')}
         WHERE id = $${paramIndex}
         RETURNING id`,
        params
      );

      if (result.rows.length === 0) {
        return reply.status(404).send({ error: 'Webhook not found' });
      }

      logger.info({ webhookId: id }, 'Webhook updated');

      return reply.send({
        id,
        message: 'Webhook updated successfully',
      });
    }
  );

  // Delete webhook
  fastify.delete(
    '/:id',
    { preHandler: [requireAuth, requireRole('admin', 'analyst')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };

      const result = await query(
        `DELETE FROM webhooks WHERE id = $1 RETURNING id`,
        [id]
      );

      if (result.rows.length === 0) {
        return reply.status(404).send({ error: 'Webhook not found' });
      }

      logger.info({ webhookId: id }, 'Webhook deleted');

      return reply.send({
        message: 'Webhook deleted successfully',
      });
    }
  );

  // Test webhook
  fastify.post(
    '/:id/test',
    { preHandler: [requireAuth, requireRole('admin', 'analyst')] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };

      const success = await testWebhook(id);

      if (success) {
        return reply.send({
          message: 'Webhook test successful',
        });
      } else {
        return reply.status(500).send({
          error: 'Webhook test failed',
        });
      }
    }
  );
}

