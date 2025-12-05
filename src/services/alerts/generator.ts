/**
 * Alert Generation Service
 * Generates security alerts based on exposure events
 */

import { logger } from '@utils/logger';
import { query } from '@db/client';
import { triggerWebhook } from '@services/webhooks/service';
import type { Alert, SightingSeverity, AlertSeverity } from '@types';

/**
 * Generate alert from high-severity sighting
 */
export async function generateAlertFromSighting(
  sightingId: string,
  orgId: string
): Promise<Alert | null> {
  // Get sighting details
  const sightingResult = await query<{
    id: string;
    indicator_id: string;
    severity: SightingSeverity;
    confidence: number;
    indicator_type: string;
    indicator_value: string;
    org_name: string;
  }>(
    `SELECT 
      s.id,
      s.indicator_id,
      s.severity,
      s.confidence,
      i.indicator_type,
      i.value as indicator_value,
      o.name as org_name
     FROM sightings s
     JOIN indicators i ON i.id = s.indicator_id
     JOIN organizations o ON o.id = s.org_id
     WHERE s.id = $1 AND s.org_id = $2`,
    [sightingId, orgId]
  );

  if (sightingResult.rows.length === 0) {
    return null;
  }

  const sighting = sightingResult.rows[0];

  // Only generate alerts for HIGH or CRITICAL severity
  if (sighting.severity !== 'HIGH' && sighting.severity !== 'CRITICAL') {
    return null;
  }

  // Check if alert already exists
  const existingAlert = await query<Alert>(
    `SELECT * FROM alerts
     WHERE sighting_id = $1 AND status != 'RESOLVED'
     LIMIT 1`,
    [sightingId]
  );

  if (existingAlert.rows.length > 0) {
    return existingAlert.rows[0];
  }

  // Map sighting severity to alert severity
  const alertSeverity: AlertSeverity =
    sighting.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH';

  // Generate alert title and description
  const title = `Exposed ${sighting.indicator_type} detected for ${sighting.org_name}`;
  const description = `A ${sighting.severity.toLowerCase()} severity exposure was detected: ${sighting.indicator_type} ${sighting.indicator_value}`;

  // Create alert
  const alertResult = await query<Alert>(
    `INSERT INTO alerts (
      org_id, indicator_id, sighting_id, severity, status,
      title, description, metadata
    )
    VALUES ($1, $2, $3, $4, 'OPEN', $5, $6, $7)
    RETURNING *`,
    [
      orgId,
      sighting.indicator_id,
      sightingId,
      alertSeverity,
      title,
      description,
      JSON.stringify({
        confidence: sighting.confidence,
        indicator_type: sighting.indicator_type,
        indicator_value: sighting.indicator_value,
      }),
    ]
  );

  const alert = alertResult.rows[0];

  logger.info(
    {
      alertId: alert.id,
      orgId,
      severity: alertSeverity,
      indicatorType: sighting.indicator_type,
    },
    'Alert generated from sighting'
  );

  // Trigger webhook
  await triggerWebhook(
    'alert.created',
    {
      alert: {
        id: alert.id,
        severity: alertSeverity,
        title,
        description,
      },
      organization: {
        id: orgId,
        name: sighting.org_name,
      },
      indicator: {
        type: sighting.indicator_type,
        value: sighting.indicator_value,
      },
    },
    orgId
  ).catch((err) => logger.error({ err }, 'Failed to trigger webhook'));

  return alert;
}

/**
 * Generate alerts for new high-severity exposures
 */
export async function generateAlertsForNewExposures(
  orgId: string,
  hours: number = 24
): Promise<Alert[]> {
  const cutoffTime = new Date();
  cutoffTime.setHours(cutoffTime.getHours() - hours);

  // Get new high-severity sightings without alerts
  const sightingsResult = await query<{ id: string }>(
    `SELECT s.id
     FROM sightings s
     LEFT JOIN alerts a ON a.sighting_id = s.id AND a.status != 'RESOLVED'
     WHERE s.org_id = $1
     AND s.severity IN ('HIGH', 'CRITICAL')
     AND s.first_seen_at >= $2
     AND a.id IS NULL
     ORDER BY s.severity DESC, s.first_seen_at DESC`,
    [orgId, cutoffTime]
  );

  const alerts: Alert[] = [];

  for (const sighting of sightingsResult.rows) {
    const alert = await generateAlertFromSighting(sighting.id, orgId);
    if (alert) {
      alerts.push(alert);
    }
  }

  logger.info(
    { orgId, alertsGenerated: alerts.length, hours },
    'Generated alerts for new exposures'
  );

  return alerts;
}

/**
 * Generate alert for significant risk score increase
 */
export async function generateRiskScoreAlert(
  orgId: string,
  currentScore: number,
  previousScore: number,
  threshold: number = 20
): Promise<Alert | null> {
  const delta = currentScore - previousScore;

  if (delta < threshold) {
    return null;
  }

  // Check for existing alert
  const existingAlert = await query<Alert>(
    `SELECT * FROM alerts
     WHERE org_id = $1
     AND metadata->>'type' = 'risk_score_increase'
     AND status != 'RESOLVED'
     AND created_at > NOW() - INTERVAL '24 hours'
     LIMIT 1`,
    [orgId]
  );

  if (existingAlert.rows.length > 0) {
    return existingAlert.rows[0];
  }

  const severity: AlertSeverity = delta >= 40 ? 'CRITICAL' : delta >= 30 ? 'HIGH' : 'MEDIUM';

  const title = `Significant risk score increase for organization`;
  const description = `Risk score increased by ${delta.toFixed(1)} points (from ${previousScore.toFixed(1)} to ${currentScore.toFixed(1)})`;

  const alertResult = await query<Alert>(
    `INSERT INTO alerts (
      org_id, severity, status, title, description, metadata
    )
    VALUES ($1, $2, 'OPEN', $3, $4, $5)
    RETURNING *`,
    [
      orgId,
      severity,
      title,
      description,
      JSON.stringify({
        type: 'risk_score_increase',
        current_score: currentScore,
        previous_score: previousScore,
        delta: delta,
      }),
    ]
  );

  const alert = alertResult.rows[0];

  logger.info(
    { alertId: alert.id, orgId, delta },
    'Risk score alert generated'
  );

  // Trigger webhook
  await triggerWebhook(
    'alert.created',
    {
      alert: {
        id: alert.id,
        severity,
        title,
        description,
      },
      organization: {
        id: orgId,
      },
      risk_score: {
        current: currentScore,
        previous: previousScore,
        delta,
      },
    },
    orgId
  ).catch((err) => logger.error({ err }, 'Failed to trigger webhook'));

  return alert;
}

