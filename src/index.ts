/**
 * DarkWave Intelligence Platform
 * Main entry point
 */

import { config } from '@config';
import { logger } from '@utils/logger';
import { startAPIServer } from '@api/server';
import { startMCPServer } from '@mcp/server';
import { ingestionWorker, parsingWorker, enrichmentWorker } from './services';
import { connectorManager } from './services/ingestion/connectors';

// Graceful shutdown handler
async function gracefulShutdown(signal: string) {
  logger.info({ signal }, 'Received shutdown signal, shutting down gracefully');

  try {
    // Stop connectors
    connectorManager.stopAll();

    // Close workers
    await ingestionWorker.close();
    await parsingWorker.close();
    await enrichmentWorker.close();

    // Close database pool
    const { closePool } = await import('@db/client');
    await closePool();

    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Main startup
async function main() {
  logger.info(
    {
      env: config.env,
      version: config.mcp.version,
    },
    'Starting DarkWave Intelligence Platform'
  );

  try {
    // Start API server
    if (process.env.START_API !== 'false') {
      await startAPIServer();
    }

    // Start MCP server (if enabled)
    if (process.env.START_MCP === 'true') {
      await startMCPServer();
    }

    // Start data source connectors
    if (process.env.START_CONNECTORS !== 'false') {
      await connectorManager.startAll();
    }

    logger.info('DarkWave Intelligence Platform started successfully');
  } catch (error) {
    logger.error({ err: error }, 'Failed to start platform');
    process.exit(1);
  }
}

// Export workers for direct import
export { ingestionWorker, parsingWorker, enrichmentWorker } from './services';

// Start if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

