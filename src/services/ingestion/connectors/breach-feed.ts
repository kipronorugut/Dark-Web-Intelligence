/**
 * Breach Feed Connector
 * Monitors breach notification feeds and databases
 */

import { logger } from '@utils/logger';
import { createIngestionJob } from '../orchestrator';
import type { Source } from '@types';

interface BreachFeedConfig {
  sourceId: string;
  feedUrl: string;
  apiKey?: string;
  pollInterval: number;
  format: 'json' | 'csv' | 'rss';
}

interface BreachEntry {
  id?: string;
  title?: string;
  description?: string;
  emails?: string[];
  domains?: string[];
  credentials?: Array<{ email: string; password: string }>;
  date?: string;
  source?: string;
  metadata?: Record<string, any>;
}

/**
 * Breach Feed Connector
 */
export class BreachFeedConnector {
  private config: BreachFeedConfig;
  private intervalId?: NodeJS.Timeout;
  private lastCheckTime: Date;
  private seenEntryIds: Set<string>;

  constructor(config: BreachFeedConfig) {
    this.config = config;
    this.lastCheckTime = new Date();
    this.seenEntryIds = new Set<string>();
  }

  /**
   * Start monitoring breach feed
   */
  async start(): Promise<void> {
    logger.info(
      { sourceId: this.config.sourceId, feedUrl: this.config.feedUrl },
      'Starting breach feed connector'
    );

    // Initial fetch
    await this.fetch();

    // Set up polling
    this.intervalId = setInterval(() => {
      this.fetch().catch((err) => {
        logger.error({ err }, 'Breach feed fetch failed');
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
    logger.info({ sourceId: this.config.sourceId }, 'Breach feed connector stopped');
  }

  /**
   * Fetch and process breach feed
   */
  private async fetch(): Promise<void> {
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'DarkWave-Intelligence/1.0',
      };

      if (this.config.apiKey) {
        headers['Authorization'] = `Bearer ${this.config.apiKey}`;
      }

      const response = await fetch(this.config.feedUrl, { headers });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      let entries: BreachEntry[] = [];

      if (this.config.format === 'json') {
        const data = await response.json();
        entries = Array.isArray(data) ? data : data.entries || data.breaches || [];
      } else if (this.config.format === 'csv') {
        const text = await response.text();
        entries = this.parseCSV(text);
      } else if (this.config.format === 'rss') {
        const text = await response.text();
        entries = this.parseRSS(text);
      }

      let newEntries = 0;

      for (const entry of entries) {
        const entryId = entry.id || `${entry.title}-${entry.date}` || Date.now().toString();

        if (this.seenEntryIds.has(entryId)) {
          continue;
        }

        // Create feed item for ingestion
        await createIngestionJob(this.config.sourceId, 'feed', {
          items: [
            {
              content: this.formatBreachEntry(entry),
              id: entryId,
              timestamp: entry.date ? new Date(entry.date) : new Date(),
              metadata: {
                title: entry.title,
                description: entry.description,
                source: entry.source,
                ...entry.metadata,
              },
            },
          ],
        });

        this.seenEntryIds.add(entryId);
        newEntries++;
      }

      this.lastCheckTime = new Date();

      if (newEntries > 0) {
        logger.info(
          { sourceId: this.config.sourceId, newEntries },
          'Ingested new breach entries'
        );
      }
    } catch (error) {
      logger.error(
        { err: error, sourceId: this.config.sourceId },
        'Failed to fetch breach feed'
      );
    }
  }

  /**
   * Format breach entry as text for parsing
   */
  private formatBreachEntry(entry: BreachEntry): string {
    const lines: string[] = [];

    if (entry.title) {
      lines.push(`Title: ${entry.title}`);
    }

    if (entry.description) {
      lines.push(`Description: ${entry.description}`);
    }

    if (entry.emails && entry.emails.length > 0) {
      lines.push(`Emails: ${entry.emails.join(', ')}`);
    }

    if (entry.domains && entry.domains.length > 0) {
      lines.push(`Domains: ${entry.domains.join(', ')}`);
    }

    if (entry.credentials && entry.credentials.length > 0) {
      for (const cred of entry.credentials) {
        lines.push(`${cred.email}:${cred.password}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Parse CSV format breach feed
   */
  private parseCSV(text: string): BreachEntry[] {
    const lines = text.split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map((h) => h.trim());
    const entries: BreachEntry[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.trim());
      const entry: BreachEntry = {};

      headers.forEach((header, index) => {
        const value = values[index];
        if (header === 'email' || header === 'emails') {
          entry.emails = value ? value.split(';').map((e) => e.trim()) : [];
        } else if (header === 'domain' || header === 'domains') {
          entry.domains = value ? value.split(';').map((d) => d.trim()) : [];
        } else if (header === 'password') {
          // Assume email:password format
          if (entry.credentials) {
            entry.credentials.push({ email: '', password: value });
          } else {
            entry.credentials = [{ email: '', password: value }];
          }
        } else {
          (entry as any)[header] = value;
        }
      });

      entries.push(entry);
    }

    return entries;
  }

  /**
   * Parse RSS format breach feed
   */
  private parseRSS(text: string): BreachEntry[] {
    // Simple RSS parser - in production use a proper RSS library
    const entries: BreachEntry[] = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;

    while ((match = itemRegex.exec(text)) !== null) {
      const itemContent = match[1];
      const titleMatch = itemContent.match(/<title>(.*?)<\/title>/);
      const descMatch = itemContent.match(/<description>(.*?)<\/description>/);
      const dateMatch = itemContent.match(/<pubDate>(.*?)<\/pubDate>/);

      entries.push({
        title: titleMatch ? titleMatch[1] : undefined,
        description: descMatch ? descMatch[1] : undefined,
        date: dateMatch ? dateMatch[1] : undefined,
      });
    }

    return entries;
  }
}

/**
 * Create and configure a breach feed connector
 */
export async function createBreachFeedConnector(
  source: Source,
  config: {
    pollInterval?: number;
    format?: 'json' | 'csv' | 'rss';
    apiKey?: string;
  } = {}
): Promise<BreachFeedConnector> {
  const connector = new BreachFeedConnector({
    sourceId: source.id,
    feedUrl: source.locator || '',
    apiKey: config.apiKey,
    pollInterval: config.pollInterval || 3600000, // 1 hour default
    format: config.format || 'json',
  });

  return connector;
}

