/**
 * Webhook Service
 * Manages webhook delivery for event notifications
 */

import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { config } from '@config';
import { query } from '@db/client';
import { logger } from '@utils/logger';
import crypto from 'crypto';
import axios, { AxiosError } from 'axios';

const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  maxRetriesPerRequest: null,
});

export const webhookQueue = new Queue('webhooks', {
  connection: redis,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  },
});

interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, any>;
}

/**
 * Generate HMAC signature for webhook payload
 */
function generateSignature(payload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
}

/**
 * Process webhook delivery job
 */
async function processWebhook(job: any): Promise<void> {
  const { webhookId, payload } = job.data;

  logger.info({ webhookId, event: payload.event }, 'Processing webhook delivery');

  const webhookResult = await query<{
    url: string;
    secret: string | null;
    headers: string;
    timeout_seconds: number;
  }>(
    `SELECT url, secret, headers, timeout_seconds 
     FROM webhooks 
     WHERE id = $1 AND is_active = TRUE`,
    [webhookId]
  );

  if (webhookResult.rows.length === 0) {
    throw new Error(`Webhook not found or inactive: ${webhookId}`);
  }

  const { url, secret, headers, timeout_seconds } = webhookResult.rows[0];
  const payloadString = JSON.stringify(payload);

  try {
    const requestHeaders: Record<string, string> = {
      'X-Webhook-Event': payload.event,
      'X-Webhook-Timestamp': payload.timestamp,
      'Content-Type': 'application/json',
      ...JSON.parse(headers || '{}'),
    };

    // Add signature if secret is configured
    if (secret) {
      requestHeaders['X-Webhook-Signature'] = generateSignature(payloadString, secret);
    }

    await axios.post(url, payload, {
      headers: requestHeaders,
      timeout: (timeout_seconds || 10) * 1000,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    logger.info({ webhookId, event: payload.event, url }, 'Webhook delivered successfully');
  } catch (error) {
    const axiosError = error as AxiosError;
    logger.error(
      {
        err: error,
        webhookId,
        url,
        status: axiosError.response?.status,
        statusText: axiosError.response?.statusText,
      },
      'Webhook delivery failed'
    );
    throw error;
  }
}

// Worker to process webhook jobs
export const webhookWorker = new Worker('webhooks', processWebhook, {
  connection: redis,
  concurrency: 10,
});

webhookWorker.on('completed', (job) => {
  logger.debug({ jobId: job.id }, 'Webhook job completed');
});

webhookWorker.on('failed', (job, err) => {
  logger.error({ err, jobId: job?.id }, 'Webhook job failed');
});

/**
 * Trigger webhook for an event
 */
export async function triggerWebhook(
  event: string,
  data: Record<string, any>,
  orgId?: string
): Promise<void> {
  const conditions: string[] = ['is_active = TRUE'];
  const params: any[] = [];
  let paramIndex = 1;

  // Filter by organization if provided
  if (orgId) {
    conditions.push(`(org_id = $${paramIndex} OR org_id IS NULL)`);
    params.push(orgId);
    paramIndex++;
  }

  // Filter by event type
  conditions.push(`$${paramIndex} = ANY(events)`);
  params.push(event);

  const webhooksResult = await query<{ id: string }>(
    `SELECT id FROM webhooks WHERE ${conditions.join(' AND ')}`,
    params
  );

  if (webhooksResult.rows.length === 0) {
    logger.debug({ event, orgId }, 'No webhooks found for event');
    return;
  }

  const payload: WebhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };

  // Queue webhook delivery jobs
  for (const webhook of webhooksResult.rows) {
    await webhookQueue.add(
      'deliver',
      {
        webhookId: webhook.id,
        payload,
      },
      {
        jobId: `${webhook.id}-${event}-${Date.now()}`,
      }
    );
  }

  logger.info(
    { event, orgId, webhookCount: webhooksResult.rows.length },
    'Webhooks queued for delivery'
  );
}

/**
 * Test webhook delivery (synchronous)
 */
export async function testWebhook(webhookId: string): Promise<boolean> {
  const testPayload: WebhookPayload = {
    event: 'webhook.test',
    timestamp: new Date().toISOString(),
    data: {
      message: 'This is a test webhook',
      test: true,
    },
  };

  try {
    await processWebhook({
      data: { webhookId, payload: testPayload },
    });
    return true;
  } catch (error) {
    logger.error({ err: error, webhookId }, 'Webhook test failed');
    return false;
  }
}

