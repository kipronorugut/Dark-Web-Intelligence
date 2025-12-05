/**
 * Export API Routes
 * Data export endpoints
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '@utils/logger';
import { requireAuth } from '@api/middleware/auth';
import { validateRequest } from '@api/middleware/validation';
import { z } from 'zod';
import { exportIndicators, exportOrgExposureReport } from '@services/export/service';
import { UUIDSchema } from '@utils/validation-schemas';

const ExportRequestSchema = z.object({
  orgId: UUIDSchema.optional(),
  indicatorTypes: z.array(z.string()).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  format: z.enum(['csv', 'json', 'pdf']).default('json'),
});

export async function exportRoutes(fastify: FastifyInstance) {
  // Export indicators
  fastify.post(
    '/indicators',
    {
      preHandler: [requireAuth],
      preValidation: [validateRequest(ExportRequestSchema)],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as any;

      const filters = {
        orgId: body.orgId,
        indicatorTypes: body.indicatorTypes,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        format: body.format || 'json',
      };

      try {
        const exportData = await exportIndicators(filters);

        const contentType =
          filters.format === 'csv'
            ? 'text/csv'
            : filters.format === 'pdf'
            ? 'application/pdf'
            : 'application/json';

        const extension = filters.format;
        const filename = `indicators-export-${Date.now()}.${extension}`;

        reply
          .header('Content-Type', contentType)
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(exportData);
      } catch (error: any) {
        logger.error({ err: error }, 'Export failed');
        reply.status(500).send({ error: error.message || 'Export failed' });
      }
    }
  );

  // Export organization exposure report
  fastify.get(
    '/orgs/:orgId',
    {
      preHandler: [requireAuth],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { orgId } = request.params as { orgId: string };
      const { format = 'pdf' } = request.query as { format?: 'csv' | 'json' | 'pdf' };

      // Validate UUID
      try {
        UUIDSchema.parse(orgId);
      } catch {
        return reply.status(400).send({ error: 'Invalid organization ID' });
      }

      try {
        const exportData = await exportOrgExposureReport(orgId, format);

        const contentType =
          format === 'csv'
            ? 'text/csv'
            : format === 'pdf'
            ? 'application/pdf'
            : 'application/json';

        const filename = `exposure-report-${orgId}-${Date.now()}.${format}`;

        reply
          .header('Content-Type', contentType)
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(exportData);
      } catch (error: any) {
        logger.error({ err: error, orgId }, 'Export failed');
        reply.status(500).send({ error: error.message || 'Export failed' });
      }
    }
  );
}

