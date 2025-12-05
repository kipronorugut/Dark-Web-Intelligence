/**
 * Validation Schemas Tests
 */

import { describe, it, expect } from 'vitest';
import {
  EmailSchema,
  DomainSchema,
  IPSchema,
  UUIDSchema,
  SearchIndicatorsRequestSchema,
  CreateOrganizationSchema,
  MCPRiskScoreRequestSchema,
} from '@utils/validation-schemas';

describe('Validation Schemas', () => {
  describe('EmailSchema', () => {
    it('should validate correct email', () => {
      expect(EmailSchema.parse('user@example.com')).toBe('user@example.com');
    });

    it('should lowercase and trim email', () => {
      expect(EmailSchema.parse('  USER@EXAMPLE.COM  ')).toBe('user@example.com');
    });

    it('should reject invalid email', () => {
      expect(() => EmailSchema.parse('invalid-email')).toThrow();
    });

    it('should reject email that is too long', () => {
      const longEmail = 'a'.repeat(250) + '@example.com';
      expect(() => EmailSchema.parse(longEmail)).toThrow();
    });
  });

  describe('DomainSchema', () => {
    it('should validate correct domain', () => {
      expect(DomainSchema.parse('example.com')).toBe('example.com');
    });

    it('should lowercase and trim domain', () => {
      expect(DomainSchema.parse('  EXAMPLE.COM  ')).toBe('example.com');
    });

    it('should reject invalid domain', () => {
      expect(() => DomainSchema.parse('invalid..domain')).toThrow();
    });
  });

  describe('IPSchema', () => {
    it('should validate correct IP address', () => {
      expect(IPSchema.parse('192.168.1.1')).toBe('192.168.1.1');
    });

    it('should reject invalid IP address', () => {
      expect(() => IPSchema.parse('999.999.999.999')).toThrow();
      expect(() => IPSchema.parse('not-an-ip')).toThrow();
    });
  });

  describe('UUIDSchema', () => {
    it('should validate correct UUID', () => {
      const uuid = '123e4567-e89b-12d3-a456-426614174000';
      expect(UUIDSchema.parse(uuid)).toBe(uuid);
    });

    it('should reject invalid UUID', () => {
      expect(() => UUIDSchema.parse('not-a-uuid')).toThrow();
    });
  });

  describe('SearchIndicatorsRequestSchema', () => {
    it('should validate correct search request', () => {
      const request = {
        domains: ['example.com'],
        emails: ['user@example.com'],
        limit: 50,
      };
      expect(SearchIndicatorsRequestSchema.parse(request)).toBeDefined();
    });

    it('should accept optional fields', () => {
      const request = {};
      expect(SearchIndicatorsRequestSchema.parse(request)).toBeDefined();
    });
  });

  describe('CreateOrganizationSchema', () => {
    it('should validate correct organization', () => {
      const org = {
        name: 'Test Org',
        primary_domain: 'example.com',
        domains: ['example.com', 'test.com'],
      };
      expect(CreateOrganizationSchema.parse(org)).toBeDefined();
    });

    it('should require name', () => {
      expect(() => CreateOrganizationSchema.parse({})).toThrow();
    });
  });

  describe('MCPRiskScoreRequestSchema', () => {
    it('should validate with orgName', () => {
      const request = { orgName: 'Test Org' };
      expect(MCPRiskScoreRequestSchema.parse(request)).toBeDefined();
    });

    it('should validate with orgId', () => {
      const request = { orgId: '123e4567-e89b-12d3-a456-426614174000' };
      expect(MCPRiskScoreRequestSchema.parse(request)).toBeDefined();
    });

    it('should reject when neither orgName nor orgId provided', () => {
      expect(() => MCPRiskScoreRequestSchema.parse({})).toThrow();
    });
  });
});

