/**
 * Query Auditor
 * Audits SQL queries for potential injection vulnerabilities
 * Only runs in development mode
 */

import { logger } from './logger';
import { config } from '@config';

/**
 * Audit query for SQL injection patterns
 * Run in development mode only
 */
export function auditQuery(sql: string, params: any[]): void {
  if (config.env !== 'development') {
    return;
  }

  // Check for string concatenation in SQL
  if (sql.includes('${') || sql.includes('`${')) {
    logger.warn(
      { sql: sql.substring(0, 200) },
      'Potential SQL injection: template literal in SQL'
    );
  }

  // Check for unparameterized values
  const paramPlaceholders = (sql.match(/\$/g) || []).length;
  if (params.length !== paramPlaceholders) {
    logger.warn(
      {
        sql: sql.substring(0, 200),
        paramPlaceholders,
        paramsLength: params.length,
      },
      'Parameter count mismatch'
    );
  }

  // Check for dangerous patterns
  const dangerousPatterns = [
    /;\s*(DROP|DELETE|TRUNCATE)/i,
    /UNION.*SELECT/i,
    /EXEC\s*\(/i,
    /xp_/i,
    /sp_/i,
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(sql)) {
      logger.error(
        { sql: sql.substring(0, 200), pattern: pattern.toString() },
        'Dangerous SQL pattern detected'
      );
    }
  }

  // Check for missing parameterization in WHERE clauses
  const whereMatches = sql.match(/WHERE\s+[^$]+=/gi);
  if (whereMatches) {
    for (const match of whereMatches) {
      if (!match.includes('$')) {
        logger.warn(
          { sql: sql.substring(0, 200), match },
          'Potential unparameterized WHERE clause'
        );
      }
    }
  }
}

