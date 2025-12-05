/**
 * Risk Scoring Engine
 * Calculates exposure risk scores for organizations
 */

import { logger } from '@utils/logger';
import { query } from '@db/client';
import { generateRiskScoreAlert } from '@services/alerts/generator';
import { getCache, setCache, invalidateCacheByTag } from '@utils/cache';
import type { ExposurePeriodType } from '@types';

/**
 * Calculate exposure risk score for an organization
 */
export async function calculateOrgExposureScore(
  orgId: string,
  periodType: ExposurePeriodType = 'MONTH',
  periodStart?: Date,
  periodEnd?: Date
): Promise<number> {
  // Generate cache key
  const cacheKey = `risk_score:${orgId}:${periodType}:${periodStart?.toISOString() || 'default'}:${periodEnd?.toISOString() || 'default'}`;

  // Check cache (5 minute TTL for scores)
  const cached = await getCache<number>(cacheKey);
  if (cached !== null) {
    logger.debug({ orgId, periodType }, 'Risk score retrieved from cache');
    return cached;
  }

  logger.info({ orgId, periodType }, 'Calculating organization exposure score');

  // Determine period dates
  const now = new Date();
  let start: Date;
  let end: Date = now;

  if (periodType === 'MONTH') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (periodType === 'WEEK') {
    const dayOfWeek = now.getDay();
    start = new Date(now);
    start.setDate(now.getDate() - dayOfWeek);
    start.setHours(0, 0, 0, 0);
  } else if (periodType === 'DAY') {
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
  } else {
    start = periodStart || new Date(now.getFullYear(), now.getMonth(), 1);
    end = periodEnd || now;
  }

  // Get exposure statistics
  const statsResult = await query<{
    credential_count: number;
    high_severity_count: number;
    unique_indicators: number;
    days_since_first: number;
    days_since_last: number;
    actor_reputation_avg: number;
  }>(
    `SELECT
      COUNT(*) FILTER (WHERE i.indicator_type = 'CREDENTIAL' OR i.indicator_type = 'EMAIL') as credential_count,
      COUNT(*) FILTER (WHERE s.severity = 'HIGH' OR s.severity = 'CRITICAL') as high_severity_count,
      COUNT(DISTINCT s.indicator_id) as unique_indicators,
      EXTRACT(EPOCH FROM (NOW() - MIN(s.first_seen_at))) / 86400 as days_since_first,
      EXTRACT(EPOCH FROM (NOW() - MAX(s.last_seen_at))) / 86400 as days_since_last,
      0.5 as actor_reputation_avg
     FROM sightings s
     JOIN indicators i ON i.id = s.indicator_id
     WHERE s.org_id = $1
     AND s.first_seen_at >= $2
     AND s.first_seen_at <= $3`,
    [orgId, start, end]
  );

  if (statsResult.rows.length === 0) {
    return 0;
  }

  const stats = statsResult.rows[0];
  const {
    credential_count,
    high_severity_count,
    unique_indicators,
    days_since_first,
    days_since_last,
    actor_reputation_avg,
  } = stats;

  // Calculate score components
  let score = 0;

  // Credential exposure (0-40 points)
  const credentialScore = Math.min(credential_count * 2, 40);
  score += credentialScore;

  // High severity sightings (0-30 points)
  const severityScore = Math.min(high_severity_count * 5, 30);
  score += severityScore;

  // Unique indicators (0-15 points)
  const indicatorScore = Math.min(unique_indicators, 15);
  score += indicatorScore;

  // Recency factor (0-10 points)
  // More recent = higher risk
  let recencyScore = 0;
  if (days_since_last < 7) {
    recencyScore = 10;
  } else if (days_since_last < 30) {
    recencyScore = 7;
  } else if (days_since_last < 90) {
    recencyScore = 4;
  }
  score += recencyScore;

  // Actor reputation (0-5 points)
  const reputationScore = actor_reputation_avg * 5;
  score += reputationScore;

  // Cap at 100
  score = Math.min(score, 100);

  // Get previous period score for delta calculation
  const previousScore = await getPreviousPeriodScore(orgId, periodType, start);

  const delta = previousScore ? score - previousScore : undefined;

  // Generate alert if significant increase
  if (previousScore && delta && delta > 20) {
    await generateRiskScoreAlert(orgId, score, previousScore, 20);
  }

  // Store score
  await storeExposureScore(orgId, periodType, start, end, score, delta, {
    credential_count,
    high_severity_count,
    unique_indicators,
    days_since_first,
    days_since_last,
    actor_reputation_avg,
    credentialScore,
    severityScore,
    indicatorScore,
    recencyScore,
    reputationScore,
  });

  logger.info(
    { orgId, score, delta, stats },
    'Organization exposure score calculated'
  );

  // Cache result (5 minutes TTL)
  await setCache(cacheKey, score, {
    ttl: 300,
    tags: ['risk_scores', `org:${orgId}`],
  });

  return score;
}

/**
 * Get previous period score for comparison
 */
async function getPreviousPeriodScore(
  orgId: string,
  periodType: ExposurePeriodType,
  currentStart: Date
): Promise<number | null> {
  let previousStart: Date;
  let previousEnd: Date;

  if (periodType === 'MONTH') {
    previousStart = new Date(currentStart);
    previousStart.setMonth(previousStart.getMonth() - 1);
    previousEnd = new Date(currentStart);
  } else if (periodType === 'WEEK') {
    previousStart = new Date(currentStart);
    previousStart.setDate(previousStart.getDate() - 7);
    previousEnd = new Date(currentStart);
  } else if (periodType === 'DAY') {
    previousStart = new Date(currentStart);
    previousStart.setDate(previousStart.getDate() - 1);
    previousEnd = new Date(currentStart);
  } else {
    return null;
  }

  const result = await query<{ score: number }>(
    `SELECT score FROM org_exposure_scores
     WHERE org_id = $1
     AND period_type = $2
     AND period_start = $3
     AND period_end = $4
     LIMIT 1`,
    [orgId, periodType, previousStart, previousEnd]
  );

  return result.rows.length > 0 ? result.rows[0].score : null;
}

/**
 * Store exposure score in database
 */
async function storeExposureScore(
  orgId: string,
  periodType: ExposurePeriodType,
  periodStart: Date,
  periodEnd: Date,
  score: number,
  delta: number | undefined,
  breakdown: Record<string, any>
): Promise<void> {
  await query(
    `INSERT INTO org_exposure_scores (
      org_id, period_type, period_start, period_end,
      score, delta_vs_previous, breakdown, computed_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
    ON CONFLICT (org_id, period_type, period_start, period_end)
    DO UPDATE SET
      score = EXCLUDED.score,
      delta_vs_previous = EXCLUDED.delta_vs_previous,
      breakdown = EXCLUDED.breakdown,
      computed_at = NOW()`,
    [
      orgId,
      periodType,
      periodStart,
      periodEnd,
      score,
      delta,
      JSON.stringify(breakdown),
    ]
  );
}

/**
 * Calculate scores for all active organizations
 */
export async function calculateAllOrgScores(
  periodType: ExposurePeriodType = 'MONTH'
): Promise<void> {
  logger.info({ periodType }, 'Calculating exposure scores for all organizations');

  const orgsResult = await query<{ id: string }>(
    `SELECT id FROM organizations WHERE is_active = TRUE`
  );

  for (const org of orgsResult.rows) {
    try {
      await calculateOrgExposureScore(org.id, periodType);
    } catch (error) {
      logger.error({ err: error, orgId: org.id }, 'Failed to calculate org score');
    }
  }

  logger.info(
    { count: orgsResult.rows.length },
    'Completed exposure score calculation for all organizations'
  );
}


