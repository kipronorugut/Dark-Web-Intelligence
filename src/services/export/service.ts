/**
 * Data Export Service
 * Exports indicators and exposure data in multiple formats
 */

import { query } from '@db/client';
import { logger } from '@utils/logger';
import { generateCSV, generateJSON, generatePDF } from './formatters';

export interface ExportFilters {
  orgId?: string;
  indicatorTypes?: string[];
  startDate?: Date;
  endDate?: Date;
  format: 'csv' | 'json' | 'pdf';
}

/**
 * Export indicators based on filters
 */
export async function exportIndicators(filters: ExportFilters): Promise<Buffer> {
  const { format, ...queryFilters } = filters;

  logger.info({ filters }, 'Starting indicator export');

  // Build query conditions
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;

  if (queryFilters.orgId) {
    conditions.push(`s.org_id = $${paramIndex}`);
    params.push(queryFilters.orgId);
    paramIndex++;
  }

  if (queryFilters.indicatorTypes && queryFilters.indicatorTypes.length > 0) {
    conditions.push(`i.indicator_type = ANY($${paramIndex}::text[])`);
    params.push(queryFilters.indicatorTypes);
    paramIndex++;
  }

  if (queryFilters.startDate) {
    conditions.push(`s.first_seen_at >= $${paramIndex}::timestamptz`);
    params.push(queryFilters.startDate);
    paramIndex++;
  }

  if (queryFilters.endDate) {
    conditions.push(`s.first_seen_at <= $${paramIndex}::timestamptz`);
    params.push(queryFilters.endDate);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Query indicators with sightings
  const data = await query(
    `SELECT 
      i.indicator_type,
      i.value,
      i.global_risk_score,
      s.severity,
      s.first_seen_at,
      s.last_seen_at,
      o.name as org_name,
      o.id as org_id
     FROM indicators i
     JOIN sightings s ON s.indicator_id = i.id
     LEFT JOIN organizations o ON o.id = s.org_id
     ${whereClause}
     ORDER BY s.first_seen_at DESC
     LIMIT 10000`,
    params
  );

  logger.info({ rowCount: data.rows.length, format }, 'Export data retrieved');

  // Generate export in requested format
  switch (format) {
    case 'csv':
      return generateCSV(data.rows);
    case 'json':
      return generateJSON(data.rows);
    case 'pdf':
      return generatePDF(data.rows, filters);
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}

/**
 * Export organization exposure report
 */
export async function exportOrgExposureReport(
  orgId: string,
  format: 'csv' | 'json' | 'pdf' = 'pdf'
): Promise<Buffer> {
  logger.info({ orgId, format }, 'Exporting organization exposure report');

  // Get organization details
  const orgResult = await query(
    `SELECT * FROM organizations WHERE id = $1`,
    [orgId]
  );

  if (orgResult.rows.length === 0) {
    throw new Error(`Organization not found: ${orgId}`);
  }

  const org = orgResult.rows[0];

  // Get exposure data
  const exposureData = await query(
    `SELECT 
      i.indicator_type,
      i.value,
      i.global_risk_score,
      s.severity,
      s.first_seen_at,
      s.last_seen_at,
      COUNT(*) OVER() as total_count
     FROM indicators i
     JOIN sightings s ON s.indicator_id = i.id
     WHERE s.org_id = $1
     ORDER BY s.severity DESC, s.first_seen_at DESC
     LIMIT 1000`,
    [orgId]
  );

  // Get risk score
  const scoreResult = await query(
    `SELECT score, delta_vs_previous, breakdown
     FROM org_exposure_scores
     WHERE org_id = $1 AND period_type = 'MONTH'
     ORDER BY computed_at DESC
     LIMIT 1`,
    [orgId]
  );

  const reportData = {
    organization: org,
    indicators: exposureData.rows,
    risk_score: scoreResult.rows[0] || null,
    generated_at: new Date().toISOString(),
  };

  switch (format) {
    case 'csv':
      return generateCSV(exposureData.rows);
    case 'json':
      return generateJSON(reportData);
    case 'pdf':
      return generatePDF(exposureData.rows, { orgId, format: 'pdf' }, org);
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}

