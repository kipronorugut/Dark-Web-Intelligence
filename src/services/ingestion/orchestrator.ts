/**
 * Ingestion Orchestrator
 * Manages ingestion jobs and coordinates connectors
 */

import { Queue, Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { config } from '@config';
import { logger } from '@utils/logger';
import { query } from '@db/client';
import { storeArtefact } from '@utils/data-lake';
import { parsingQueue } from '../parsing/service';
import type { IngestionJob } from '@types';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  maxRetriesPerRequest: null, // Required for BullMQ
});

export const ingestionQueue = new Queue('ingestion', {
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
 * Create an ingestion job
 */
export async function createIngestionJob(
  sourceId: string,
  jobType: 'file' | 'message' | 'feed',
  payload: Record<string, any>
): Promise<string> {
  const job = await ingestionQueue.add('ingest', {
    sourceId,
    jobType,
    payload,
    createdAt: new Date().toISOString(),
  });

  logger.info(
    { jobId: job.id, sourceId, jobType },
    'Created ingestion job'
  );

  return job.id!;
}

/**
 * Process ingestion job
 */
async function processIngestionJob(job: Job) {
  const { sourceId, jobType, payload } = job.data;
  const startTime = Date.now();

  logger.info(
    { jobId: job.id, sourceId, jobType },
    'Processing ingestion job'
  );

  try {
    let artefactId: string;
    let recordsProcessed = 0;

    switch (jobType) {
      case 'file':
        artefactId = await ingestFile(sourceId, payload);
        recordsProcessed = 1; // File counts as one artefact
        break;

      case 'message':
        artefactId = await ingestMessage(sourceId, payload);
        recordsProcessed = 1;
        break;

      case 'feed':
        const results = await ingestFeed(sourceId, payload);
        artefactId = results.artefactId;
        recordsProcessed = results.count;
        break;

      default:
        throw new Error(`Unknown job type: ${jobType}`);
    }

    const duration = Date.now() - startTime;

    logger.info(
      {
        jobId: job.id,
        sourceId,
        artefactId,
        recordsProcessed,
        duration,
      },
      'Ingestion job completed'
    );

    return {
      artefactId,
      recordsProcessed,
      duration,
    };
  } catch (error) {
    logger.error(
      { err: error, jobId: job.id, sourceId },
      'Ingestion job failed'
    );
    throw error;
  }
}

/**
 * Ingest a file (stealer log, dump, etc.)
 */
async function ingestFile(
  sourceId: string,
  payload: {
    filename: string;
    data: Buffer | string;
    metadata?: Record<string, any>;
  }
): Promise<string> {
  const { filename, data, metadata } = payload;

  // Store in data lake
  const storageUri = await storeArtefact(
    sourceId,
    filename,
    typeof data === 'string' ? Buffer.from(data) : data,
    metadata
  );

  // Create artefact record
  const result = await query<{ id: string }>(
    `INSERT INTO artefacts (source_id, storage_uri, title, metadata, captured_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id`,
    [sourceId, storageUri, filename, JSON.stringify(metadata || {})]
  );

  const artefactId = result.rows[0].id;

  // Emit event for parsing service
  await parsingQueue.add('parse', {
    artefactId,
    sourceId,
    type: 'file',
  });

  return artefactId;
}

/**
 * Ingest a message (Telegram, Discord, etc.)
 */
async function ingestMessage(
  sourceId: string,
  payload: {
    content: string;
    messageId?: string;
    timestamp?: Date;
    metadata?: Record<string, any>;
  }
): Promise<string> {
  const { content, messageId, timestamp, metadata } = payload;

  // Store message in data lake
  const filename = `message_${messageId || Date.now()}.txt`;
  const storageUri = await storeArtefact(
    sourceId,
    filename,
    content,
    metadata
  );

  // Create artefact record
  const result = await query<{ id: string }>(
    `INSERT INTO artefacts (source_id, storage_uri, title, metadata, captured_at, original_ts)
     VALUES ($1, $2, $3, $4, NOW(), $5)
     RETURNING id`,
    [
      sourceId,
      storageUri,
      `Message ${messageId || 'unknown'}`,
      JSON.stringify(metadata || {}),
      timestamp || new Date(),
    ]
  );

  const artefactId = result.rows[0].id;

  // Emit event for parsing service
  await parsingQueue.add('parse', {
    artefactId,
    sourceId,
    type: 'message',
  });

  return artefactId;
}

/**
 * Ingest a feed (batch of items)
 */
async function ingestFeed(
  sourceId: string,
  payload: {
    items: Array<{
      content: string;
      id?: string;
      timestamp?: Date;
      metadata?: Record<string, any>;
    }>;
  }
): Promise<{ artefactId: string; count: number }> {
  const { items } = payload;
  let count = 0;

  // For feeds, we create a single artefact containing all items
  const feedData = JSON.stringify(items, null, 2);
  const filename = `feed_${Date.now()}.json`;
  const storageUri = await storeArtefact(sourceId, filename, feedData);

  const result = await query<{ id: string }>(
    `INSERT INTO artefacts (source_id, storage_uri, title, metadata, captured_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id`,
    [
      sourceId,
      storageUri,
      `Feed with ${items.length} items`,
      JSON.stringify({ itemCount: items.length }),
    ]
  );

  const artefactId = result.rows[0].id;
  count = items.length;

  // Emit event for parsing service
  await parsingQueue.add('parse', {
    artefactId,
    sourceId,
    type: 'feed',
    itemCount: items.length,
  });

  return { artefactId, count };
}

// Worker to process ingestion jobs
export const ingestionWorker = new Worker(
  'ingestion',
  processIngestionJob,
  {
    connection: redis,
    concurrency: 5,
  }
);

ingestionWorker.on('completed', (job) => {
  logger.debug({ jobId: job.id }, 'Ingestion job completed');
});

ingestionWorker.on('failed', (job, err) => {
  logger.error(
    { err, jobId: job?.id },
    'Ingestion job failed'
  );
});


