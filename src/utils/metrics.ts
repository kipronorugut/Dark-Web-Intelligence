/**
 * Prometheus Metrics
 * Metrics collection for monitoring and alerting
 */

import { Registry, Counter, Histogram, Gauge } from 'prom-client';
import { logger } from './logger';

export const register = new Registry();

// API Metrics
export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

// Business Metrics
export const indicatorsProcessed = new Counter({
  name: 'indicators_processed_total',
  help: 'Total indicators processed',
  labelNames: ['type', 'source'],
  registers: [register],
});

export const riskScoresCalculated = new Counter({
  name: 'risk_scores_calculated_total',
  help: 'Total risk scores calculated',
  labelNames: ['org_id'],
  registers: [register],
});

export const activeOrganizations = new Gauge({
  name: 'active_organizations',
  help: 'Number of active organizations',
  registers: [register],
});

// Queue Metrics
export const queueJobDuration = new Histogram({
  name: 'queue_job_duration_seconds',
  help: 'Duration of queue jobs',
  labelNames: ['queue', 'job_type', 'status'],
  registers: [register],
});

export const queueJobTotal = new Counter({
  name: 'queue_jobs_total',
  help: 'Total queue jobs',
  labelNames: ['queue', 'job_type', 'status'],
  registers: [register],
});

// Database Metrics
export const dbQueryDuration = new Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['query_type'],
  registers: [register],
});

export const dbConnectionsActive = new Gauge({
  name: 'db_connections_active',
  help: 'Active database connections',
  registers: [register],
});

// Cache Metrics
export const cacheHits = new Counter({
  name: 'cache_hits_total',
  help: 'Total cache hits',
  labelNames: ['cache_type'],
  registers: [register],
});

export const cacheMisses = new Counter({
  name: 'cache_misses_total',
  help: 'Total cache misses',
  labelNames: ['cache_type'],
  registers: [register],
});

// Register default metrics (CPU, memory, etc.)
import { collectDefaultMetrics } from 'prom-client';
collectDefaultMetrics({ register });

// Update active organizations gauge periodically
export async function updateActiveOrganizationsGauge(): Promise<void> {
  try {
    const { query } = await import('@db/client');
    const result = await query<{ count: number }>(
      `SELECT COUNT(*) as count FROM organizations WHERE is_active = TRUE`
    );
    activeOrganizations.set(result.rows[0]?.count || 0);
  } catch (error) {
    logger.error({ err: error }, 'Failed to update active organizations gauge');
  }
}

// Start periodic updates (every 30 seconds)
if (typeof setInterval !== 'undefined') {
  setInterval(updateActiveOrganizationsGauge, 30000);
  updateActiveOrganizationsGauge(); // Initial update
}

