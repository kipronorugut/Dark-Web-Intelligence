/**
 * Indicators API Routes
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '@db/client';
import { logger } from '@utils/logger';
import { validateRequest } from '@api/middleware/validation';
import { getCache, setCache } from '@utils/cache';
import { z } from 'zod';
import { DomainSchema, EmailSchema, IPSchema } from '@utils/validation-schemas';
import type { Indicator, Sighting, Organization, SearchIndicatorsResponse } from '@types';

interface SearchParams {
  domains?: string;
  emails?: string;
  ips?: string;
  orgName?: string;
  start?: string;
  end?: string;
  limit?: number;
  offset?: number;
}

// Query string schema for search endpoint (handles comma-separated values)
const SearchIndicatorsQuerySchema = z.object({
  domains: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(',').map((d) => d.trim()) : undefined)),
  emails: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(',').map((e) => e.trim()) : undefined)),
  ips: z
    .string()
    .optional()
    .transform((val) => (val ? val.split(',').map((ip) => ip.trim()) : undefined)),
  orgName: z.string().min(1).max(255).optional(),
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 100))
    .pipe(z.number().int().min(1).max(1000)),
  offset: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 0))
    .pipe(z.number().int().min(0)),
});

export async function indicatorRoutes(fastify: FastifyInstance) {
  // Search indicators
  fastify.get<{ Querystring: SearchParams }>(
    '/search',
    {
      preValidation: [validateRequest(SearchIndicatorsQuerySchema)],
    },
    async (request: FastifyRequest<{ Querystring: SearchParams }>, reply: FastifyReply) => {
      const startTime = Date.now();
      const {
        domains,
        emails,
        ips,
        orgName,
        start,
        end,
        limit = 100,
        offset = 0,
      } = request.query;

      // Generate cache key
      const cacheKey = `indicators:search:${JSON.stringify({
        domains,
        emails,
        ips,
        orgName,
        start,
        end,
        limit,
        offset,
      })}`;

      // Try cache first
      const cached = await getCache<SearchIndicatorsResponse>(cacheKey);
      if (cached) {
        logger.debug({ cacheKey }, 'Search results retrieved from cache');
        return reply.send(cached);
      }

      // Build query conditions
      const conditions: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      // Domain filter
      if (domains) {
        const domainList = domains.split(',').map((d) => d.trim());
        conditions.push(
          `(i.value = ANY($${paramIndex}::text[]) OR i.value LIKE ANY($${paramIndex}::text[]))`
        );
        params.push(domainList.map((d) => `%${d}%`));
        paramIndex++;
      }

      // Email filter
      if (emails) {
        const emailList = emails.split(',').map((e) => e.trim().toLowerCase());
        conditions.push(
          `(i.indicator_type = 'EMAIL' AND i.value = ANY($${paramIndex}::text[]))`
        );
        params.push(emailList);
        paramIndex++;
      }

      // IP filter
      if (ips) {
        const ipList = ips.split(',').map((ip) => ip.trim());
        conditions.push(
          `(i.indicator_type = 'IP_ADDRESS' AND i.value = ANY($${paramIndex}::text[]))`
        );
        params.push(ipList);
        paramIndex++;
      }

      // Organization filter
      if (orgName) {
        conditions.push(
          `(o.name ILIKE $${paramIndex} OR o.primary_domain ILIKE $${paramIndex})`
        );
        params.push(`%${orgName}%`);
        paramIndex++;
      }

      // Time range filter
      if (start) {
        conditions.push(`s.first_seen_at >= $${paramIndex}::timestamptz`);
        params.push(start);
        paramIndex++;
      }
      if (end) {
        conditions.push(`s.first_seen_at <= $${paramIndex}::timestamptz`);
        params.push(end);
        paramIndex++;
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      // Get indicators with sightings
      const result = await query<
        Indicator & {
          sighting_id: string;
          sighting_severity: string;
          sighting_confidence: number;
          sighting_first_seen: Date;
          org_id: string | null;
          org_name: string | null;
        }
      >(
        `SELECT DISTINCT
          i.*,
          s.id as sighting_id,
          s.severity as sighting_severity,
          s.confidence as sighting_confidence,
          s.first_seen_at as sighting_first_seen,
          o.id as org_id,
          o.name as org_name
        FROM indicators i
        JOIN sightings s ON s.indicator_id = i.id
        LEFT JOIN organizations o ON o.id = s.org_id
        ${whereClause}
        ORDER BY i.last_seen_at DESC, i.global_risk_score DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        [...params, limit, offset]
      );

      // Group by indicator
      const indicatorMap = new Map<string, any>();
      for (const row of result.rows) {
        const indicatorId = row.id;
        if (!indicatorMap.has(indicatorId)) {
          indicatorMap.set(indicatorId, {
            indicator: {
              id: row.id,
              indicator_type: row.indicator_type,
              value: row.value,
              normalized_value: row.normalized_value,
              first_seen_at: row.first_seen_at,
              last_seen_at: row.last_seen_at,
              global_risk_score: row.global_risk_score,
              metadata: row.metadata,
              created_at: row.created_at,
              updated_at: row.updated_at,
            },
            sightings: [],
            org: row.org_id
              ? {
                  id: row.org_id,
                  name: row.org_name,
                }
              : undefined,
            risk_score: row.global_risk_score,
          });
        }

        const entry = indicatorMap.get(indicatorId)!;
        entry.sightings.push({
          id: row.sighting_id,
          severity: row.sighting_severity,
          confidence: row.sighting_confidence,
          first_seen_at: row.sighting_first_seen,
        });
      }

      const exposures = Array.from(indicatorMap.values());
      const queryTime = Date.now() - startTime;

      const response: SearchIndicatorsResponse = {
        exposures,
        total: exposures.length,
        query_time_ms: queryTime,
      };

      // Cache for 5 minutes
      await setCache(cacheKey, response, {
        ttl: 300,
        tags: ['indicators', 'search'],
      });

      return reply.send(response);
    }
  );

  // Get indicator by ID
  fastify.get<{ Params: { id: string } }>(
    '/:id',
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { id } = request.params;

      // Try cache first
      const cacheKey = `indicator:${id}`;
      const cached = await getCache<any>(cacheKey);
      if (cached) {
        return reply.send(cached);
      }

      const indicatorResult = await query<Indicator>(
        `SELECT * FROM indicators WHERE id = $1`,
        [id]
      );

      if (indicatorResult.rows.length === 0) {
        return reply.status(404).send({ error: 'Indicator not found' });
      }

      const indicator = indicatorResult.rows[0];

      // Get all sightings for this indicator
      const sightingsResult = await query<
        Sighting & { org_name: string | null; source_name: string }
      >(
        `SELECT s.*, o.name as org_name, src.name as source_name
         FROM sightings s
         LEFT JOIN organizations o ON o.id = s.org_id
         JOIN sources src ON src.id = s.source_id
         WHERE s.indicator_id = $1
         ORDER BY s.first_seen_at DESC`,
        [id]
      );

      const response = {
        indicator,
        sightings: sightingsResult.rows,
        total_sightings: sightingsResult.rows.length,
      };

      // Cache for 1 hour
      await setCache(cacheKey, response, {
        ttl: 3600,
        tags: ['indicators', `indicator:${id}`],
      });

      return reply.send(response);
    }
  );
}

