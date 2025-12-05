/**
 * Query Builder Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryBuilder } from '@utils/query-builder';
import { query } from '@db/client';

// Mock the database client
vi.mock('@db/client', () => ({
  query: vi.fn(),
}));

describe('QueryBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Query Construction', () => {
    it('should build simple SELECT query', async () => {
      const qb = new QueryBuilder()
        .select('*')
        .from('indicators')
        .limit(10);

      await qb.execute();

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM indicators'),
        expect.any(Array)
      );
    });

    it('should build query with WHERE conditions', async () => {
      const qb = new QueryBuilder()
        .select(['id', 'value'])
        .from('indicators')
        .where('indicator_type = ?', 'EMAIL')
        .where('value = ?', 'test@example.com');

      await qb.execute();

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE'),
        ['EMAIL', 'test@example.com']
      );
    });

    it('should build query with WHERE IN', async () => {
      const qb = new QueryBuilder()
        .select('*')
        .from('indicators')
        .whereIn('value', ['test1@example.com', 'test2@example.com']);

      await qb.execute();

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('ANY'),
        expect.arrayContaining([expect.arrayContaining(['test1@example.com', 'test2@example.com'])])
      );
    });

    it('should build query with ORDER BY', async () => {
      const qb = new QueryBuilder();
      qb.select('*');
      qb.from('indicators');
      qb.orderBy('created_at', 'DESC');
      qb.orderBy('value', 'ASC');

      await qb.execute();

      const call = (query as any).mock.calls[0][0];
      expect(call).toContain('ORDER BY');
      expect(call).toContain('created_at DESC');
      expect(call).toContain('value ASC');
    });

    it('should build query with JOIN', async () => {
      const qb = new QueryBuilder()
        .select(['i.*', 's.severity'])
        .from('indicators')
        .join('JOIN sightings s ON s.indicator_id = i.id')
        .where('s.org_id = ?', 'org-123');

      await qb.execute();

      const call = (query as any).mock.calls[0][0];
      expect(call).toContain('JOIN sightings');
    });
  });

  describe('Error Handling', () => {
    it('should throw error if FROM not set', async () => {
      const qb = new QueryBuilder().select('*');
      await expect(qb.execute()).rejects.toThrow('FROM clause is required');
    });

    it('should throw error if SELECT not set', async () => {
      const qb = new QueryBuilder().from('indicators');
      await expect(qb.execute()).rejects.toThrow('SELECT fields are required');
    });

    it('should throw error for invalid table name', () => {
      expect(() => new QueryBuilder().from('invalid-table-name!')).toThrow();
    });

    it('should throw error for invalid field name', () => {
      expect(() => new QueryBuilder().orderBy('invalid-field!', 'ASC')).toThrow();
    });
  });

  describe('Reset', () => {
    it('should reset builder state', () => {
      const qb = new QueryBuilder()
        .select('*')
        .from('indicators')
        .where('id = ?', '123');

      qb.reset();

      // Should throw error because state is reset
      expect(async () => await qb.execute()).rejects.toThrow();
    });
  });
});

