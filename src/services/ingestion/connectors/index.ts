/**
 * Data Source Connectors
 * Factory for creating and managing data source connectors
 */

import { logger } from '@utils/logger';
import { query } from '@db/client';
import { createPasteSiteConnector, PasteSiteConnector } from './paste-site';
import { createBreachFeedConnector, BreachFeedConnector } from './breach-feed';
import type { Source, SourceType } from '@types';

type Connector = PasteSiteConnector | BreachFeedConnector;

class ConnectorManager {
  private connectors: Map<string, Connector> = new Map();

  /**
   * Start all active connectors
   */
  async startAll(): Promise<void> {
    logger.info('Starting all data source connectors');

    const sources = await query<Source>(
      `SELECT * FROM sources WHERE metadata->>'enabled' = 'true' OR metadata->>'enabled' IS NULL`
    );

    for (const source of sources.rows) {
      try {
        await this.startConnector(source);
      } catch (error) {
        logger.error(
          { err: error, sourceId: source.id, sourceType: source.source_type },
          'Failed to start connector'
        );
      }
    }

    logger.info(
      { count: this.connectors.size },
      'All connectors started'
    );
  }

  /**
   * Start a specific connector
   */
  async startConnector(source: Source): Promise<void> {
    // Stop existing connector if running
    this.stopConnector(source.id);

    let connector: Connector;

    switch (source.source_type) {
      case 'PASTE_SITE':
        connector = await createPasteSiteConnector(source, {
          pollInterval: source.metadata?.pollInterval || 300000,
          keywords: source.metadata?.keywords || [],
          apiKey: source.metadata?.apiKey,
        });
        break;

      case 'BREACH_FEED':
        connector = await createBreachFeedConnector(source, {
          pollInterval: source.metadata?.pollInterval || 3600000,
          format: source.metadata?.format || 'json',
          apiKey: source.metadata?.apiKey,
        });
        break;

      case 'TELEGRAM':
        // TODO: Implement Telegram connector
        logger.warn({ sourceId: source.id }, 'Telegram connector not yet implemented');
        return;

      default:
        logger.warn(
          { sourceId: source.id, sourceType: source.source_type },
          'Unknown source type, skipping'
        );
        return;
    }

    await connector.start();
    this.connectors.set(source.id, connector);

    logger.info(
      { sourceId: source.id, sourceType: source.source_type },
      'Connector started'
    );
  }

  /**
   * Stop a specific connector
   */
  stopConnector(sourceId: string): void {
    const connector = this.connectors.get(sourceId);
    if (connector) {
      connector.stop();
      this.connectors.delete(sourceId);
      logger.info({ sourceId }, 'Connector stopped');
    }
  }

  /**
   * Stop all connectors
   */
  stopAll(): void {
    logger.info('Stopping all connectors');
    for (const [sourceId, connector] of this.connectors) {
      connector.stop();
    }
    this.connectors.clear();
  }

  /**
   * Get status of all connectors
   */
  getStatus(): Array<{ sourceId: string; active: boolean }> {
    return Array.from(this.connectors.keys()).map((sourceId) => ({
      sourceId,
      active: true,
    }));
  }
}

// Singleton instance
export const connectorManager = new ConnectorManager();

