/**
 * Parsing Service
 * Extracts structured data from raw artefacts
 */

import { Queue, Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { config } from '@config';
import { logger } from '@utils/logger';
import { query } from '@db/client';
import { getArtefact } from '@utils/data-lake';
import { enrichmentQueue } from '../enrichment/service';
import { generateAlertFromSighting } from '@services/alerts/generator';
import { invalidateCacheByTag } from '@utils/cache';
import {
  isValidEmail,
  isValidDomain,
  isValidIP,
  normalizeEmail,
  normalizeDomain,
  extractDomainFromEmail,
  isEmailProvider,
} from '@utils/validators';
import { encryptSensitiveData } from '@utils/encryption';
import type { ParsedRecord, IndicatorType } from '@types';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  maxRetriesPerRequest: null, // Required for BullMQ
});

export const parsingQueue = new Queue('parsing', {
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
 * Parse an artefact
 */
async function parseArtefact(job: Job) {
  const { artefactId, sourceId, type } = job.data;
  const startTime = Date.now();

  logger.info(
    { jobId: job.id, artefactId, sourceId, type },
    'Starting artefact parsing'
  );

  try {
    // Get artefact metadata
    const artefactResult = await query<{
      storage_uri: string;
      metadata: string;
    }>(
      `SELECT storage_uri, metadata FROM artefacts WHERE id = $1`,
      [artefactId]
    );

    if (artefactResult.rows.length === 0) {
      throw new Error(`Artefact not found: ${artefactId}`);
    }

    const { storage_uri, metadata: metadataJson } = artefactResult.rows[0];
    const metadata = JSON.parse(metadataJson || '{}');

    // Retrieve artefact content
    const content = await getArtefact(storage_uri);
    const text = content.toString('utf-8');

    // Parse based on type
    let records: ParsedRecord[] = [];

    if (type === 'file') {
      records = await parseFile(text, metadata);
    } else if (type === 'message') {
      records = await parseMessage(text, metadata);
    } else if (type === 'feed') {
      records = await parseFeed(text, metadata);
    }

    // Store parsed records
    let indicatorsCreated = 0;
    let credentialsCreated = 0;

    const indicatorIds: string[] = [];

    for (const record of records) {
      if (record.type === 'indicator') {
        const indicatorId = await upsertIndicator(record.data);
        const sightingId = await createSighting(indicatorId, artefactId, sourceId, record);
        indicatorIds.push(indicatorId);
        indicatorsCreated++;

        // Generate alert for high-severity sightings
        if (record.confidence >= 0.9) {
          const sightingResult = await query<{ org_id: string | null }>(
            `SELECT org_id FROM sightings WHERE id = $1`,
            [sightingId]
          );
          if (sightingResult.rows[0]?.org_id) {
            await generateAlertFromSighting(sightingId, sightingResult.rows[0].org_id).catch(
              (err: Error) => logger.error({ err }, 'Failed to generate alert')
            );
          }
        }
      } else if (record.type === 'credential') {
        // Credentials are also indicators
        const indicatorId = await upsertCredential(record.data);
        const sightingId = await createSighting(indicatorId, artefactId, sourceId, record);
        indicatorIds.push(indicatorId);
        credentialsCreated++;

        // Always generate alert for credentials
        const sightingResult = await query<{ org_id: string | null }>(
          `SELECT org_id FROM sightings WHERE id = $1`,
          [sightingId]
        );
        if (sightingResult.rows[0]?.org_id) {
          await generateAlertFromSighting(sightingId, sightingResult.rows[0].org_id).catch(
            (err: Error) => logger.error({ err }, 'Failed to generate alert')
          );
        }
      }
    }

    // Trigger enrichment for all new indicators
    if (indicatorIds.length > 0) {
      await enrichmentQueue.add('enrich', {
        indicatorIds,
        orgId: undefined,
      });

      // Invalidate relevant caches
      // Get organization IDs that were affected
      const orgIds = await query<{ org_id: string }>(
        `SELECT DISTINCT org_id FROM sightings 
         WHERE indicator_id = ANY($1) AND org_id IS NOT NULL`,
        [indicatorIds]
      );

      // Invalidate organization caches
      for (const row of orgIds.rows) {
        await invalidateCacheByTag(`org:${row.org_id}`).catch((err) =>
          logger.error({ err }, 'Failed to invalidate org cache')
        );
        await invalidateCacheByTag('risk_scores').catch((err) =>
          logger.error({ err }, 'Failed to invalidate risk scores cache')
        );
      }

      // Invalidate indicator search caches
      await invalidateCacheByTag('indicators').catch((err) =>
        logger.error({ err }, 'Failed to invalidate indicators cache')
      );
      await invalidateCacheByTag('search').catch((err) =>
        logger.error({ err }, 'Failed to invalidate search cache')
      );
    }

    const duration = Date.now() - startTime;

    logger.info(
      {
        jobId: job.id,
        artefactId,
        indicatorsCreated,
        credentialsCreated,
        totalRecords: records.length,
        duration,
      },
      'Artefact parsing completed'
    );

    return {
      indicatorsCreated,
      credentialsCreated,
      totalRecords: records.length,
      duration,
    };
  } catch (error) {
    logger.error(
      { err: error, jobId: job.id, artefactId },
      'Artefact parsing failed'
    );
    throw error;
  }
}

/**
 * Parse a file (stealer log, dump, etc.)
 */
async function parseFile(
  content: string,
  metadata: Record<string, any>
): Promise<ParsedRecord[]> {
  const records: ParsedRecord[] = [];
  const seenEmails = new Set<string>();
  const seenDomains = new Set<string>();
  const seenIPs = new Set<string>();
  const seenCredentials = new Set<string>();

  // Try to detect format
  const isJSON = content.trim().startsWith('{') || content.trim().startsWith('[');
  const isCSV = content.includes(',') && content.split('\n').length > 1;

  let lines: string[] = [];

  if (isJSON) {
    try {
      const json = JSON.parse(content);
      if (Array.isArray(json)) {
        lines = json.map((item) => JSON.stringify(item));
      } else {
        lines = [JSON.stringify(json)];
      }
    } catch {
      lines = content.split('\n');
    }
  } else if (isCSV) {
    lines = content.split('\n');
  } else {
    lines = content.split('\n');
  }

  for (const line of lines) {
    if (!line.trim() || line.length > 10000) continue; // Skip empty or extremely long lines

    // Enhanced email pattern (more accurate)
    const emailRegex =
      /\b[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\b/g;
    const emailMatches = line.matchAll(emailRegex);

    for (const match of emailMatches) {
      const email = normalizeEmail(match[0]);
      if (isValidEmail(email) && !seenEmails.has(email)) {
        // Skip common email providers if configured
        const domain = extractDomainFromEmail(email);
        if (domain && !isEmailProvider(domain)) {
          records.push({
            type: 'indicator',
            data: {
              indicator_type: 'EMAIL',
              value: email,
            },
            confidence: 0.9,
            source_metadata: metadata,
          });
          seenEmails.add(email);
        }
      }
    }

    // Enhanced domain pattern (exclude emails)
    const domainRegex =
      /\b(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,})\b/g;
    const domainMatches = line.matchAll(domainRegex);

    for (const match of domainMatches) {
      const domain = normalizeDomain(match[1]);
      if (
        isValidDomain(domain) &&
        !seenDomains.has(domain) &&
        !seenEmails.has(`test@${domain}`) // Avoid duplicates with emails
      ) {
        records.push({
          type: 'indicator',
          data: {
            indicator_type: 'DOMAIN',
            value: domain,
          },
          confidence: 0.8,
          source_metadata: metadata,
        });
        seenDomains.add(domain);
      }
    }

    // Enhanced IP address pattern
    const ipRegex =
      /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g;
    const ipMatches = line.matchAll(ipRegex);

    for (const match of ipMatches) {
      const ip = match[0];
      if (isValidIP(ip) && !seenIPs.has(ip)) {
        records.push({
          type: 'indicator',
          data: {
            indicator_type: 'IP_ADDRESS',
            value: ip,
          },
          confidence: 0.7,
          source_metadata: metadata,
        });
        seenIPs.add(ip);
      }
    }

    // Enhanced credential pattern
    // Pattern: email:password or email|password or email password
    const credPatterns = [
      /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,})\s*[:|]\s*([^\s]+)/g,
      /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,})\s+([^\s]{3,})/g,
    ];

    for (const pattern of credPatterns) {
      const credMatches = line.matchAll(pattern);
      for (const match of credMatches) {
        const email = normalizeEmail(match[1]);
        const password = match[2];

        if (isValidEmail(email) && password && password.length >= 3) {
          const credKey = `${email}:${password}`;
          if (!seenCredentials.has(credKey)) {
            records.push({
              type: 'credential',
              data: {
                indicator_type: 'CREDENTIAL',
                value: credKey,
                email: email,
                password: password,
              },
              confidence: 0.85,
              source_metadata: metadata,
            });
            seenCredentials.add(credKey);
          }
        }
      }
    }
  }

  logger.debug(
    {
      emails: seenEmails.size,
      domains: seenDomains.size,
      ips: seenIPs.size,
      credentials: seenCredentials.size,
    },
    'Parsed file indicators'
  );

  return records;
}

/**
 * Parse a message (Telegram, Discord, etc.)
 */
async function parseMessage(
  content: string,
  metadata: Record<string, any>
): Promise<ParsedRecord[]> {
  // Similar to file parsing but may have different context
  return parseFile(content, metadata);
}

/**
 * Parse a feed (JSON array of items)
 */
async function parseFeed(
  content: string,
  metadata: Record<string, any>
): Promise<ParsedRecord[]> {
  const records: ParsedRecord[] = [];

  try {
    const items = JSON.parse(content);
    if (Array.isArray(items)) {
      for (const item of items) {
        const itemContent = typeof item === 'string' ? item : JSON.stringify(item);
        const itemRecords = await parseFile(itemContent, {
          ...metadata,
          feedItem: true,
        });
        records.push(...itemRecords);
      }
    }
  } catch (error) {
    logger.warn({ err: error }, 'Failed to parse feed as JSON, treating as text');
    return parseFile(content, metadata);
  }

  return records;
}

/**
 * Upsert an indicator
 */
async function upsertIndicator(data: {
  indicator_type: IndicatorType;
  value: string;
}): Promise<string> {
  const { indicator_type, value } = data;

  const result = await query<{ id: string }>(
    `INSERT INTO indicators (indicator_type, value, first_seen_at, last_seen_at)
     VALUES ($1, $2, NOW(), NOW())
     ON CONFLICT (indicator_type, value)
     DO UPDATE SET last_seen_at = NOW(), updated_at = NOW()
     RETURNING id`,
    [indicator_type, value]
  );

  return result.rows[0].id;
}

/**
 * Upsert a credential (special case of indicator)
 * Passwords are encrypted before storage
 */
async function upsertCredential(data: {
  indicator_type: IndicatorType;
  value: string;
  email?: string;
  password?: string;
}): Promise<string> {
  const { indicator_type, value, email, password } = data;

  // Encrypt password before storage - NEVER store plaintext
  const encryptedPassword = password ? encryptSensitiveData(password) : undefined;

  // Store the credential combo with encrypted password
  const result = await query<{ id: string }>(
    `INSERT INTO indicators (indicator_type, value, metadata, first_seen_at, last_seen_at)
     VALUES ($1, $2, $3, NOW(), NOW())
     ON CONFLICT (indicator_type, value)
     DO UPDATE SET last_seen_at = NOW(), updated_at = NOW(), metadata = $3
     RETURNING id`,
    [
      indicator_type,
      value,
      JSON.stringify({
        email,
        password_encrypted: encryptedPassword, // Never store plaintext
        encrypted: true,
        encryption_version: '1.0',
      }),
    ]
  );

  const indicatorId = result.rows[0].id;

  // Also create/update the email indicator separately
  if (email) {
    await upsertIndicator({
      indicator_type: 'EMAIL',
      value: email.toLowerCase(),
    });
  }

  if (config.env === 'development') {
    logger.debug({ indicatorId, email }, 'Credential stored with encrypted password');
  }

  return indicatorId;
}

/**
 * Create a sighting linking indicator to artefact
 */
async function createSighting(
  indicatorId: string,
  artefactId: string,
  sourceId: string,
  record: ParsedRecord
): Promise<string> {
  // Try to resolve organization from indicator
  let orgId: string | undefined;

  if (record.data.value) {
    const emailMatch = record.data.value.match(/([^@]+)@(.+)/);
    if (emailMatch) {
      const domain = emailMatch[2];
      const orgResult = await query<{ id: string }>(
        `SELECT id FROM organizations
         WHERE primary_domain = $1 OR $1 = ANY(domains)
         LIMIT 1`,
        [domain]
      );
      if (orgResult.rows.length > 0) {
        orgId = orgResult.rows[0].id;
      }
    }
  }

  const severity = record.confidence >= 0.9 ? 'HIGH' : record.confidence >= 0.7 ? 'MEDIUM' : 'LOW';

  const result = await query<{ id: string }>(
    `INSERT INTO sightings (
      indicator_id, artefact_id, source_id, org_id,
      first_seen_at, last_seen_at, confidence, severity, context
    )
    VALUES ($1, $2, $3, $4, NOW(), NOW(), $5, $6, $7)
    RETURNING id`,
    [
      indicatorId,
      artefactId,
      sourceId,
      orgId,
      record.confidence,
      severity,
      JSON.stringify(record.source_metadata || {}),
    ]
  );

  return result.rows[0].id;
}

// Worker to process parsing jobs
export const parsingWorker = new Worker('parsing', parseArtefact, {
  connection: redis,
  concurrency: 10,
});

parsingWorker.on('completed', (job) => {
  logger.debug({ jobId: job.id }, 'Parsing job completed');
});

parsingWorker.on('failed', (job, err) => {
  logger.error({ err, jobId: job?.id }, 'Parsing job failed');
});


