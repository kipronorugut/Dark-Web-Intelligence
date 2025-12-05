/**
 * Exposure API Routes
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '@db/client';
import { logger } from '@utils/logger';
import { calculateOrgExposureScore } from '@services/risk-scoring/service';
import type { OrgExposureScore, Organization, RiskScoreResponse } from '@types';

interface OrgParams {
  id: string;
}

interface ExposureQuery {
  period?: 'DAY' | 'WEEK' | 'MONTH';
  start?: string;
  end?: string;
}

export async function exposureRoutes(fastify: FastifyInstance) {
  // Get exposure score for organization
  fastify.get<{ Params: OrgParams; Querystring: ExposureQuery }>(
    '/orgs/:id',
    async (
      request: FastifyRequest<{ Params: OrgParams; Querystring: ExposureQuery }>,
      reply: FastifyReply
    ) => {
      const { id } = request.params;
      const { period = 'MONTH', start, end } = request.query;

      // Get organization
      const orgResult = await query<Organization>(
        `SELECT * FROM organizations WHERE id = $1 AND is_active = TRUE`,
        [id]
      );

      if (orgResult.rows.length === 0) {
        return reply.status(404).send({ error: 'Organization not found' });
      }

      const org = orgResult.rows[0];

      // Calculate or get latest score
      const periodStart = start ? new Date(start) : undefined;
      const periodEnd = end ? new Date(end) : undefined;

      const score = await calculateOrgExposureScore(
        id,
        period,
        periodStart,
        periodEnd
      );

      // Get score details
      const scoreResult = await query<OrgExposureScore>(
        `SELECT * FROM org_exposure_scores
         WHERE org_id = $1
         AND period_type = $2
         ORDER BY computed_at DESC
         LIMIT 1`,
        [id, period]
      );

      const scoreDetails = scoreResult.rows[0];

      // Get exposure statistics
      const statsResult = await query<{
        total_indicators: number;
        total_credentials: number;
        high_severity: number;
        last_seen: Date | null;
      }>(
        `SELECT
          COUNT(DISTINCT s.indicator_id) as total_indicators,
          COUNT(*) FILTER (WHERE i.indicator_type IN ('CREDENTIAL', 'EMAIL')) as total_credentials,
          COUNT(*) FILTER (WHERE s.severity IN ('HIGH', 'CRITICAL')) as high_severity,
          MAX(s.last_seen_at) as last_seen
         FROM sightings s
         JOIN indicators i ON i.id = s.indicator_id
         WHERE s.org_id = $1`,
        [id]
      );

      const stats = statsResult.rows[0];

      const response: RiskScoreResponse = {
        org_id: id,
        org_name: org.name,
        score,
        delta_vs_previous: scoreDetails?.delta_vs_previous,
        breakdown: scoreDetails?.breakdown || {
          credentials_last_30_days: stats.total_credentials,
          high_severity_sightings: stats.high_severity,
          actor_reputation_factor: 0.5,
          recency_factor: stats.last_seen
            ? Math.max(0, 10 - Math.floor((Date.now() - stats.last_seen.getTime()) / (1000 * 60 * 60 * 24)))
            : 0,
        },
        period: {
          start: scoreDetails?.period_start || new Date(),
          end: scoreDetails?.period_end || new Date(),
        },
      };

      return reply.send(response);
    }
  );

  // Get exposure history for organization
  fastify.get<{ Params: OrgParams }>(
    '/orgs/:id/history',
    async (request: FastifyRequest<{ Params: OrgParams }>, reply: FastifyReply) => {
      const { id } = request.params;

      const result = await query<OrgExposureScore>(
        `SELECT * FROM org_exposure_scores
         WHERE org_id = $1
         ORDER BY period_start DESC
         LIMIT 12`,
        [id]
      );

      return reply.send({
        scores: result.rows,
        total: result.rows.length,
      });
    }
  );

  // Get top exposed organizations
  fastify.get(
    '/top',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const limit = parseInt((request.query as any).limit || '10', 10);

      const result = await query<
        Organization & {
          current_score: number;
          delta: number | null;
          indicator_count: number;
        }
      >(
        `SELECT
          o.*,
          e.score as current_score,
          e.delta_vs_previous as delta,
          COUNT(DISTINCT s.indicator_id) as indicator_count
         FROM organizations o
         LEFT JOIN org_exposure_scores e ON e.org_id = o.id
           AND e.period_type = 'MONTH'
           AND e.computed_at = (
             SELECT MAX(computed_at)
             FROM org_exposure_scores
             WHERE org_id = o.id AND period_type = 'MONTH'
           )
         LEFT JOIN sightings s ON s.org_id = o.id
         WHERE o.is_active = TRUE
         GROUP BY o.id, e.score, e.delta_vs_previous
         ORDER BY current_score DESC NULLS LAST, indicator_count DESC
         LIMIT $1`,
        [limit]
      );

      return reply.send({
        organizations: result.rows,
        total: result.rows.length,
      });
    }
  );
}

