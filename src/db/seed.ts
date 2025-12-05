/**
 * Database Seed Script
 * Populates database with sample data for testing
 */

import { query, closePool } from './client';
import { logger } from '@utils/logger';

async function seed() {
  try {
    logger.info('Starting database seed...');

    // Create sample source
    const sourceResult = await query<{ id: string }>(
      `INSERT INTO sources (name, source_type, reliability, metadata)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [
        'Sample Stealer Provider',
        'STEALER_DUMP',
        0.8,
        JSON.stringify({ provider: 'test', region: 'global' }),
      ]
    );

    const sourceId =
      sourceResult.rows[0]?.id ||
      (
        await query<{ id: string }>(
          `SELECT id FROM sources WHERE name = $1`,
          ['Sample Stealer Provider']
        )
      ).rows[0].id;

    // Create sample organization
    const orgResult = await query<{ id: string }>(
      `INSERT INTO organizations (
        name, primary_domain, domains, sector, country_code
      )
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT DO NOTHING
      RETURNING id`,
      [
        'Example Healthcare Corp',
        'examplehealth.com',
        ['examplehealth.com', 'ehc.com'],
        'Healthcare',
        'US',
      ]
    );

    const orgId =
      orgResult.rows[0]?.id ||
      (
        await query<{ id: string }>(
          `SELECT id FROM organizations WHERE name = $1`,
          ['Example Healthcare Corp']
        )
      ).rows[0].id;

    logger.info(
      { sourceId, orgId },
      'Created sample source and organization'
    );

    // Create sample artefact
    const artefactResult = await query<{ id: string }>(
      `INSERT INTO artefacts (
        source_id, storage_uri, title, description, captured_at
      )
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id`,
      [
        sourceId,
        's3://darkwave-raw/test/sample_stealer_log.txt',
        'Sample Stealer Log',
        'Test data for development',
      ]
    );

    const artefactId = artefactResult.rows[0].id;

    // Create sample indicators
    const sampleEmails = [
      'john.doe@examplehealth.com',
      'jane.smith@examplehealth.com',
      'admin@examplehealth.com',
    ];

    for (const email of sampleEmails) {
      // Create indicator
      const indicatorResult = await query<{ id: string }>(
        `INSERT INTO indicators (
          indicator_type, value, first_seen_at, last_seen_at, global_risk_score
        )
        VALUES ($1, $2, NOW(), NOW(), $3)
        ON CONFLICT (indicator_type, value)
        DO UPDATE SET last_seen_at = NOW()
        RETURNING id`,
        ['EMAIL', email.toLowerCase(), 75],
      );

      const indicatorId = indicatorResult.rows[0].id;

      // Create sighting
      await query(
        `INSERT INTO sightings (
          indicator_id, artefact_id, source_id, org_id,
          first_seen_at, last_seen_at, confidence, severity, summary
        )
        VALUES ($1, $2, $3, $4, NOW(), NOW(), $5, $6, $7)`,
        [
          indicatorId,
          artefactId,
          sourceId,
          orgId,
          0.9,
          'HIGH',
          `Found in stealer log: ${email}`,
        ]
      );
    }

    logger.info('Database seed completed successfully');
  } catch (error) {
    logger.error({ err: error }, 'Database seed failed');
    throw error;
  } finally {
    await closePool();
  }
}

seed();

