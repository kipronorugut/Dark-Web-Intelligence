/**
 * Paste Site Connector
 * Monitors paste sites for exposed credentials and data dumps
 */

import { logger } from '@utils/logger';
import { createIngestionJob } from '../orchestrator';
import type { Source } from '@types';

interface PasteSiteConfig {
  sourceId: string;
  baseUrl: string;
  apiKey?: string;
  pollInterval: number; // milliseconds
  keywords: string[]; // Keywords to search for
}

/**
 * Monitor paste site for new pastes
 */
export class PasteSiteConnector {
  private config: PasteSiteConfig;
  private intervalId?: NodeJS.Timeout;
  private lastCheckTime: Date;
  private seenPasteIds: Set<string>;

  constructor(config: PasteSiteConfig) {
    this.config = config;
    this.lastCheckTime = new Date();
    this.seenPasteIds = new Set<string>();
  }

  /**
   * Start monitoring paste site
   */
  async start(): Promise<void> {
    logger.info(
      { sourceId: this.config.sourceId, baseUrl: this.config.baseUrl },
      'Starting paste site connector'
    );

    // Initial scan
    await this.scan();

    // Set up polling
    this.intervalId = setInterval(() => {
      this.scan().catch((err) => {
        logger.error({ err }, 'Paste site scan failed');
      });
    }, this.config.pollInterval);
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
    logger.info({ sourceId: this.config.sourceId }, 'Paste site connector stopped');
  }

  /**
   * Scan for new pastes
   */
  private async scan(): Promise<void> {
    try {
      // For MVP, we'll use a simple HTTP fetch
      // In production, use proper paste site APIs
      const response = await fetch(`${this.config.baseUrl}/api/recent`, {
        headers: this.config.apiKey
          ? { 'Authorization': `Bearer ${this.config.apiKey}` }
          : {},
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const pastes = Array.isArray(data) ? data : data.pastes || [];

      let newPastes = 0;

      for (const paste of pastes) {
        // Skip if we've seen this paste
        if (this.seenPasteIds.has(paste.id || paste.key)) {
          continue;
        }

        // Check if paste matches keywords
        const content = paste.content || paste.text || '';
        const title = paste.title || paste.name || '';
        const matches = this.config.keywords.some(
          (keyword) =>
            content.toLowerCase().includes(keyword.toLowerCase()) ||
            title.toLowerCase().includes(keyword.toLowerCase())
        );

        if (matches || this.config.keywords.length === 0) {
          // Ingest this paste
          await createIngestionJob(this.config.sourceId, 'message', {
            content: content,
            messageId: paste.id || paste.key,
            timestamp: paste.date ? new Date(paste.date) : new Date(),
            metadata: {
              paste_id: paste.id || paste.key,
              title: title,
              url: paste.url || `${this.config.baseUrl}/${paste.id || paste.key}`,
              author: paste.author,
              source_type: 'PASTE_SITE',
            },
          });

          this.seenPasteIds.add(paste.id || paste.key);
          newPastes++;
        }
      }

      this.lastCheckTime = new Date();

      if (newPastes > 0) {
        logger.info(
          { sourceId: this.config.sourceId, newPastes },
          'Ingested new pastes'
        );
      }
    } catch (error) {
      logger.error(
        { err: error, sourceId: this.config.sourceId },
        'Failed to scan paste site'
      );
    }
  }
}

/**
 * Create and configure a paste site connector
 */
export async function createPasteSiteConnector(
  source: Source,
  config: {
    pollInterval?: number;
    keywords?: string[];
    apiKey?: string;
  } = {}
): Promise<PasteSiteConnector> {
  const connector = new PasteSiteConnector({
    sourceId: source.id,
    baseUrl: source.locator || 'https://pastebin.com',
    apiKey: config.apiKey,
    pollInterval: config.pollInterval || 300000, // 5 minutes default
    keywords: config.keywords || [
      'password',
      'credential',
      'leak',
      'dump',
      'breach',
      'database',
      'sql',
      'email:password',
    ],
  });

  return connector;
}

