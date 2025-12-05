/**
 * Query Builder Utility
 * Safe SQL query construction to prevent injection
 * All user input is parameterized
 */

import { query, QueryResult } from '@db/client';
import { logger } from './logger';
import { config } from '@config';

export class QueryBuilder {
  private selectFields: string[] = [];
  private fromTable: string = '';
  private joins: string[] = [];
  private conditions: string[] = [];
  private params: any[] = [];
  private orderByClauses: string[] = [];
  private groupBy: string[] = [];
  private limitValue?: number;
  private offsetValue?: number;

  /**
   * Add SELECT fields
   */
  select(fields: string | string[]): this {
    if (Array.isArray(fields)) {
      this.selectFields.push(...fields);
    } else {
      this.selectFields.push(fields);
    }
    return this;
  }

  /**
   * Set FROM table
   */
  from(table: string): this {
    // Validate table name (prevent injection)
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)) {
      throw new Error(`Invalid table name: ${table}`);
    }
    this.fromTable = table;
    return this;
  }

  /**
   * Add JOIN clause
   */
  join(joinClause: string): this {
    this.joins.push(joinClause);
    return this;
  }

  /**
   * Add WHERE condition with parameters
   */
  where(condition: string, ...params: any[]): this {
    // Replace ? placeholders with $N
    let paramIndex = this.params.length + 1;
    const processedCondition = condition.replace(/\?/g, () => {
      return `$${paramIndex++}`;
    });

    this.conditions.push(processedCondition);
    this.params.push(...params);
    return this;
  }

  /**
   * Add WHERE IN condition
   */
  whereIn(field: string, values: any[]): this {
    if (values.length === 0) {
      this.conditions.push('1=0'); // Always false
      return this;
    }

    // Validate field name
    if (!/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(field)) {
      throw new Error(`Invalid field name: ${field}`);
    }

    const paramIndex = this.params.length + 1;
    const arrayType = this.getArrayType(values[0]);

    this.conditions.push(
      `${field} = ANY($${paramIndex}::${arrayType}[])`
    );
    this.params.push(values);
    return this;
  }

  /**
   * Add ORDER BY clause
   */
  orderBy(field: string, direction: 'ASC' | 'DESC' = 'ASC'): this {
    // Validate field name
    if (!/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(field)) {
      throw new Error(`Invalid field name: ${field}`);
    }

    if (direction !== 'ASC' && direction !== 'DESC') {
      throw new Error(`Invalid ORDER BY direction: ${direction}`);
    }

    this.orderByClauses.push(`${field} ${direction}`);
    return this;
  }

  /**
   * Add GROUP BY clause
   */
  groupBy(field: string | string[]): this {
    if (Array.isArray(field)) {
      this.groupBy.push(...field);
    } else {
      this.groupBy.push(field);
    }
    return this;
  }

  /**
   * Set LIMIT
   */
  limit(count: number): this {
    if (count < 0 || !Number.isInteger(count)) {
      throw new Error(`Invalid LIMIT value: ${count}`);
    }
    this.limitValue = count;
    return this;
  }

  /**
   * Set OFFSET
   */
  offset(count: number): this {
    if (count < 0 || !Number.isInteger(count)) {
      throw new Error(`Invalid OFFSET value: ${count}`);
    }
    this.offsetValue = count;
    return this;
  }

  /**
   * Get PostgreSQL array type from value
   */
  private getArrayType(value: any): string {
    if (typeof value === 'string') return 'text';
    if (typeof value === 'number') {
      return Number.isInteger(value) ? 'integer' : 'numeric';
    }
    if (typeof value === 'boolean') return 'boolean';
    return 'text';
  }

  /**
   * Execute the query
   */
  async execute<T = any>(): Promise<QueryResult<T>> {
    if (!this.fromTable) {
      throw new Error('FROM clause is required');
    }

    if (this.selectFields.length === 0) {
      throw new Error('SELECT fields are required');
    }

    let sql = `SELECT ${this.selectFields.join(', ')} FROM ${this.fromTable}`;

    if (this.joins.length > 0) {
      sql += ' ' + this.joins.join(' ');
    }

    if (this.conditions.length > 0) {
      sql += ' WHERE ' + this.conditions.join(' AND ');
    }

    if (this.groupBy.length > 0) {
      sql += ' GROUP BY ' + this.groupBy.join(', ');
    }

    if (this.orderByClauses.length > 0) {
      sql += ' ORDER BY ' + this.orderByClauses.join(', ');
    }

    if (this.limitValue !== undefined) {
      sql += ` LIMIT $${this.params.length + 1}`;
      this.params.push(this.limitValue);
    }

    if (this.offsetValue !== undefined) {
      sql += ` OFFSET $${this.params.length + 1}`;
      this.params.push(this.offsetValue);
    }

    // Audit query in development
    if (config.env === 'development') {
      logger.debug(
        {
          sql: sql.substring(0, 200),
          paramCount: this.params.length,
        },
        'Executing query'
      );
    }

    return query<T>(sql, this.params);
  }

  /**
   * Reset the builder
   */
  reset(): this {
    this.selectFields = [];
    this.fromTable = '';
    this.joins = [];
    this.conditions = [];
    this.params = [];
    this.orderByClauses = [];
    this.groupBy = [];
    this.limitValue = undefined;
    this.offsetValue = undefined;
    return this;
  }
}

