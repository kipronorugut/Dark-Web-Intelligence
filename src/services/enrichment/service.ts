/**
 * Enrichment & Entity Resolution Service
 * Deduplicates entities, maps to organizations, and enriches context
 */

import { Queue, Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { config } from '@config';
import { logger } from '@utils/logger';
import { query } from '@db/client';
import {
  resolveOrganizationFromDomain,
  resolveOrganizationFromEmail,
  autoCreateOrganization,
} from './org-resolver';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  maxRetriesPerRequest: null, // Required for BullMQ
});

export const enrichmentQueue = new Queue('enrichment', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  },
});

/**
 * Enrich indicators and resolve organizations
 */
async function enrichIndicators(job: Job) {
  const { orgId, indicatorIds } = job.data;
  const startTime = Date.now();

  logger.info(
    { jobId: job.id, orgId, indicatorCount: indicatorIds?.length },
    'Starting enrichment job'
  );

  try {
    if (orgId) {
      await enrichOrganization(orgId);
    } else if (indicatorIds) {
      for (const indicatorId of indicatorIds) {
        await enrichIndicator(indicatorId);
      }
    } else {
      // Periodic enrichment of all unenriched indicators
      await enrichAllPending();
    }

    const duration = Date.now() - startTime;
    logger.info({ jobId: job.id, duration }, 'Enrichment job completed');

    return { duration };
  } catch (error) {
    logger.error({ err: error, jobId: job.id }, 'Enrichment job failed');
    throw error;
  }
}

/**
 * Enrich a specific organization
 */
async function enrichOrganization(orgId: string): Promise<void> {
  logger.debug({ orgId }, 'Enriching organization');

  // Get all indicators associated with this org
  const indicatorsResult = await query<{
    id: string;
    indicator_type: string;
    value: string;
  }>(
    `SELECT DISTINCT i.id, i.indicator_type, i.value
     FROM indicators i
     JOIN sightings s ON s.indicator_id = i.id
     WHERE s.org_id = $1`,
    [orgId]
  );

  for (const indicator of indicatorsResult.rows) {
    await enrichIndicator(indicator.id);
  }

  // Update organization metadata if needed
  await updateOrganizationMetadata(orgId);
}

/**
 * Enrich a specific indicator
 */
async function enrichIndicator(indicatorId: string): Promise<void> {
  // Resolve organization from indicator value
  const indicatorResult = await query<{
    indicator_type: string;
    value: string;
  }>(`SELECT indicator_type, value FROM indicators WHERE id = $1`, [indicatorId]);

  if (indicatorResult.rows.length === 0) return;

  const { indicator_type, value } = indicatorResult.rows[0];

  // For emails, extract domain and map to organization
  if (indicator_type === 'EMAIL') {
    const org = await resolveOrganizationFromEmail(value);
    if (org) {
      await query(
        `UPDATE sightings
         SET org_id = $1, updated_at = NOW()
         WHERE indicator_id = $2 AND org_id IS NULL`,
        [org.id, indicatorId]
      );
      logger.debug({ email: value, orgId: org.id }, 'Mapped email to organization');
    } else {
      // Try domain extraction
      const emailMatch = value.match(/([^@]+)@(.+)/);
      if (emailMatch) {
        const domain = emailMatch[2];
        await mapDomainToOrganization(domain, indicatorId);
      }
    }
  }

  // For domains, map directly
  if (indicator_type === 'DOMAIN') {
    await mapDomainToOrganization(value, indicatorId);
  }

  // Update global risk score based on sightings
  await updateIndicatorRiskScore(indicatorId);
}

/**
 * Map domain to organization and update sightings
 */
async function mapDomainToOrganization(
  domain: string,
  indicatorId: string
): Promise<void> {
  let org = await resolveOrganizationFromDomain(domain);

  // Auto-create organization if enabled (configurable)
  if (!org && config.env === 'development') {
    try {
      org = await autoCreateOrganization(domain);
      logger.info({ domain, orgId: org.id }, 'Auto-created organization');
    } catch (error) {
      logger.warn({ err: error, domain }, 'Failed to auto-create organization');
    }
  }

  if (org) {
    // Update sightings to link to organization
    await query(
      `UPDATE sightings
       SET org_id = $1, updated_at = NOW()
       WHERE indicator_id = $2 AND org_id IS NULL`,
      [org.id, indicatorId]
    );

    logger.debug(
      { domain, orgId: org.id, indicatorId },
      'Mapped domain to organization'
    );
  }
}

/**
 * Update indicator global risk score
 */
async function updateIndicatorRiskScore(indicatorId: string): Promise<void> {
  // Calculate risk based on:
  // - Number of sightings
  // - Severity distribution
  // - Recency
  // - Organization count

  const statsResult = await query<{
    sighting_count: number;
    high_severity_count: number;
    org_count: number;
    days_since_first: number;
  }>(
    `SELECT
      COUNT(*) as sighting_count,
      COUNT(*) FILTER (WHERE severity = 'HIGH' OR severity = 'CRITICAL') as high_severity_count,
      COUNT(DISTINCT org_id) as org_count,
      EXTRACT(EPOCH FROM (NOW() - MIN(first_seen_at))) / 86400 as days_since_first
     FROM sightings
     WHERE indicator_id = $1`,
    [indicatorId]
  );

  if (statsResult.rows.length === 0) return;

  const stats = statsResult.rows[0];
  const {
    sighting_count,
    high_severity_count,
    org_count,
    days_since_first,
  } = stats;

  // Simple risk scoring formula
  let riskScore = 0;

  // Base score from sighting count (capped at 30)
  riskScore += Math.min(sighting_count * 2, 30);

  // High severity multiplier
  riskScore += high_severity_count * 10;

  // Organization count (more orgs = higher risk)
  riskScore += org_count * 5;

  // Recency factor (more recent = higher risk)
  if (days_since_first < 30) {
    riskScore += 20;
  } else if (days_since_first < 90) {
    riskScore += 10;
  }

  // Cap at 100
  riskScore = Math.min(riskScore, 100);

  await query(
    `UPDATE indicators
     SET global_risk_score = $1, updated_at = NOW()
     WHERE id = $2`,
    [riskScore, indicatorId]
  );

  logger.debug(
    { indicatorId, riskScore, stats },
    'Updated indicator risk score'
  );
}

/**
 * Update organization metadata
 */
async function updateOrganizationMetadata(orgId: string): Promise<void> {
  // Could add logic to fetch external data, update sector, etc.
  // For now, just log
  logger.debug({ orgId }, 'Organization metadata updated');
}

/**
 * Enrich all pending indicators (periodic job)
 */
async function enrichAllPending(): Promise<void> {
  // Get indicators that haven't been enriched recently
  const indicatorsResult = await query<{ id: string }>(
    `SELECT id FROM indicators
     WHERE updated_at < NOW() - INTERVAL '1 hour'
     ORDER BY updated_at ASC
     LIMIT 100`
  );

  for (const row of indicatorsResult.rows) {
    await enrichIndicator(row.id);
  }

  logger.info(
    { count: indicatorsResult.rows.length },
    'Enriched pending indicators'
  );
}

// Worker to process enrichment jobs
export const enrichmentWorker = new Worker('enrichment', enrichIndicators, {
  connection: redis,
  concurrency: 5,
});

enrichmentWorker.on('completed', (job) => {
  logger.debug({ jobId: job.id }, 'Enrichment job completed');
});

enrichmentWorker.on('failed', (job, err) => {
  logger.error({ err, jobId: job?.id }, 'Enrichment job failed');
});


