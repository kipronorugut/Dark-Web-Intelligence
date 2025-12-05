/**
 * Database Migration Script
 * Runs the schema.sql file to set up the database
 */

import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { query, closePool } from './client';
import { logger } from '@utils/logger';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function migrate() {
  try {
    logger.info('Starting database migration...');

    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    // Split by semicolons and execute each statement
    // PostgreSQL allows multiple statements in one query
    await query(schema);

    logger.info('Database migration completed successfully');
  } catch (error) {
    logger.error({ err: error }, 'Database migration failed');
    process.exit(1);
  } finally {
    await closePool();
  }
}

migrate();


