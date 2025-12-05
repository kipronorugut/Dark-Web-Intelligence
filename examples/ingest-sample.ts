/**
 * Example: Ingest Sample Data
 * Demonstrates how to ingest stealer log data into DarkWave
 */

import { createIngestionJob } from '../src/services/ingestion/orchestrator';
import { query } from '../src/db/client';
import { logger } from '../src/utils/logger';

async function ingestSample() {
  try {
    // First, ensure we have a source
    const sourceResult = await query<{ id: string }>(
      `INSERT INTO sources (name, source_type, reliability)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      ['Example Stealer Feed', 'STEALER_DUMP', 0.85]
    );

    const sourceId =
      sourceResult.rows[0]?.id ||
      (
        await query<{ id: string }>(
          `SELECT id FROM sources WHERE name = $1`,
          ['Example Stealer Feed']
        )
      ).rows[0].id;

    logger.info({ sourceId }, 'Using source');

    // Sample stealer log content
    const stealerLogContent = `
user1@example.com:password123
admin@example.com:admin2024
john.doe@examplehealth.com:SecurePass!2024
jane.smith@examplehealth.com:MyPassword123
192.168.1.100
example.com
https://example.com/login
`;

    // Create ingestion job
    const jobId = await createIngestionJob(
      sourceId,
      'file',
      {
        filename: 'sample_stealer_log_2025.txt',
        data: Buffer.from(stealerLogContent),
        metadata: {
          source: 'example_feed',
          date: new Date().toISOString(),
          type: 'stealer_log',
        },
      }
    );

    logger.info({ jobId }, 'Created ingestion job');

    // Wait a bit for processing
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Check results
    const indicatorsResult = await query(
      `SELECT COUNT(*) as count FROM indicators`
    );
    const sightingsResult = await query(
      `SELECT COUNT(*) as count FROM sightings`
    );

    logger.info(
      {
        indicators: indicatorsResult.rows[0].count,
        sightings: sightingsResult.rows[0].count,
      },
      'Ingestion complete'
    );
  } catch (error) {
    logger.error({ err: error }, 'Ingestion failed');
    process.exit(1);
  }
}

ingestSample();

