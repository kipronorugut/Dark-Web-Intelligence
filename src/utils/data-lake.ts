/**
 * Data Lake Client (MinIO/S3)
 * Handles storage and retrieval of raw artefacts
 */

import { Client } from 'minio';
import { config } from '@config';
import { logger } from '@utils/logger';

let minioClient: Client | null = null;

export function getDataLakeClient(): Client {
  if (!minioClient) {
    minioClient = new Client({
      endPoint: config.dataLake.endpoint.split(':')[0],
      port: parseInt(config.dataLake.endpoint.split(':')[1] || '9000', 10),
      useSSL: config.dataLake.useSSL,
      accessKey: config.dataLake.accessKey,
      secretKey: config.dataLake.secretKey,
    });

    // Ensure bucket exists
    ensureBucket().catch((err) => {
      logger.error({ err }, 'Failed to ensure data lake bucket exists');
    });
  }

  return minioClient;
}

async function ensureBucket(): Promise<void> {
  const client = getDataLakeClient();
  const bucketExists = await client.bucketExists(config.dataLake.bucket);

  if (!bucketExists) {
    await client.makeBucket(config.dataLake.bucket, config.dataLake.region);
    logger.info({ bucket: config.dataLake.bucket }, 'Created data lake bucket');
  }
}

/**
 * Store a raw artefact in the data lake
 * Returns the storage URI
 */
export async function storeArtefact(
  sourceId: string,
  filename: string,
  data: Buffer | string,
  metadata?: Record<string, any>
): Promise<string> {
  const client = getDataLakeClient();
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  // Partition path: raw/{source}/{year}/{month}/{day}/{filename}
  const objectName = `raw/${sourceId}/${year}/${month}/${day}/${filename}`;

  const buffer = typeof data === 'string' ? Buffer.from(data) : data;

  await client.putObject(config.dataLake.bucket, objectName, buffer, {
    'Content-Type': 'application/octet-stream',
    ...(metadata && { 'X-Metadata': JSON.stringify(metadata) }),
  });

  const uri = `s3://${config.dataLake.bucket}/${objectName}`;
  logger.debug({ uri, size: buffer.length }, 'Stored artefact in data lake');

  return uri;
}

/**
 * Retrieve an artefact from the data lake
 */
export async function getArtefact(uri: string): Promise<Buffer> {
  const client = getDataLakeClient();
  const match = uri.match(/s3:\/\/([^\/]+)\/(.+)/);
  if (!match) {
    throw new Error(`Invalid storage URI: ${uri}`);
  }

  const [, bucket, objectName] = match;
  const stream = await client.getObject(bucket, objectName);
  const chunks: Buffer[] = [];

  return new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

/**
 * Check if data lake is accessible
 */
export async function healthCheck(): Promise<boolean> {
  try {
    const client = getDataLakeClient();
    await client.bucketExists(config.dataLake.bucket);
    return true;
  } catch (error) {
    logger.error({ err: error }, 'Data lake health check failed');
    return false;
  }
}


