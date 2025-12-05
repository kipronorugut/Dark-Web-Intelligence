/**
 * MCP Server Entry Point
 * Standalone entry point for Docker MCP Toolkit
 */

import { logger } from '@utils/logger';
import { startMCPServer } from './server';

async function main() {
  logger.info('Starting DarkWave MCP Server');

  try {
    await startMCPServer();
  } catch (error) {
    logger.error({ err: error }, 'Failed to start MCP server');
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down MCP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down MCP server');
  process.exit(0);
});

main();

