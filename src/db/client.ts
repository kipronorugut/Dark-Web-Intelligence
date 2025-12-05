/**
 * PostgreSQL Database Client
 * Connection pool management and query utilities
 */

import pg from 'pg';
import { config } from '@config';
import { logger } from '@utils/logger';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new Pool({
      host: config.database.host,
      port: config.database.port,
      database: config.database.database,
      user: config.database.user,
      password: config.database.password,
      ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
      max: config.database.maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    pool.on('error', (err) => {
      logger.error({ err }, 'Unexpected database pool error');
    });

    pool.on('connect', () => {
      if (config.env === 'development') {
        logger.debug('New database connection established');
      }
    });
  }

  return pool;
}

export async function query<T = any>(
  text: string,
  params?: any[]
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const pool = getPool();

  // Audit query for potential injection
  if (params) {
    const { auditQuery } = await import('@utils/query-auditor');
    auditQuery(text, params);
  }

  // Ensure all queries use parameters when they contain user input
  if (!params || params.length === 0) {
    // Allow queries without params only if they contain no user input
    if (text.includes('${') || text.includes('`${')) {
      throw new Error(
        'Queries with template literals must use parameterized queries. ' +
          'Use query() with params array instead.'
      );
    }
  }

  try {
    const result = await pool.query<T>(text, params || []);
    const duration = Date.now() - start;

    if (config.env === 'development') {
      logger.debug(
        {
          query: text.substring(0, 100),
          duration,
          rows: result.rowCount,
        },
        'Database query executed'
      );
    }

    return result;
  } catch (error) {
    logger.error(
      { err: error, query: text.substring(0, 100) },
      'Database query failed'
    );
    throw error;
  }
}

export async function transaction<T>(
  callback: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error({ err: error }, 'Transaction rolled back');
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('Database pool closed');
  }
}

// Health check
export async function healthCheck(): Promise<boolean> {
  try {
    const result = await query('SELECT 1 as health');
    return result.rows[0]?.health === 1;
  } catch (error) {
    logger.error({ err: error }, 'Database health check failed');
    return false;
  }
}


