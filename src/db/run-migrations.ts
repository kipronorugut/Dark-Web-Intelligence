/**
 * Run Additional Migrations
 * Runs migration files from the migrations directory
 */

import { readFileSync } from 'fs';
import { readdir } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { query, closePool } from './client';
import { logger } from '@utils/logger';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function runMigrations() {
  try {
    logger.info('Starting additional migrations...');

    const migrationsDir = join(__dirname, 'migrations');
    const files = await readdir(migrationsDir);
    const migrationFiles = files
      .filter((f) => f.endsWith('.sql'))
      .sort(); // Run in order

    for (const file of migrationFiles) {
      logger.info({ file }, 'Running migration');
      const migrationPath = join(migrationsDir, file);
      const migrationSQL = readFileSync(migrationPath, 'utf-8');

      // Execute migration
      await query(migrationSQL);
      logger.info({ file }, 'Migration completed');
    }

    logger.info('All migrations completed successfully');
  } catch (error) {
    logger.error({ err: error }, 'Migration failed');
    process.exit(1);
  } finally {
    await closePool();
  }
}

runMigrations();

