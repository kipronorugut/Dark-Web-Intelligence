/**
 * Validation Schemas
 * Zod schemas for API input validation
 * Prevents injection attacks and malformed data
 */

import { z } from 'zod';

// Indicator type schemas
export const IndicatorTypeSchema = z.enum([
  'EMAIL',
  'DOMAIN',
  'IP_ADDRESS',
  'URL',
  'HASH',
  'USERNAME',
  'CREDENTIAL',
  'TOKEN',
  'OTHER',
]);

// Email validation
export const EmailSchema = z
  .string()
  .transform((val) => val.toLowerCase().trim())
  .pipe(z.string().email('Invalid email format').max(254, 'Email too long'));

// Domain validation
export const DomainSchema = z
  .string()
  .transform((val) => val.toLowerCase().trim())
  .pipe(
    z
      .string()
      .min(1, 'Domain cannot be empty')
      .max(253, 'Domain too long')
      .regex(
        /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/,
        'Invalid domain format'
      )
  );

// IP address validation
export const IPSchema = z
  .string()
  .regex(
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
    'Invalid IP address format'
  );

// UUID validation
export const UUIDSchema = z.string().uuid('Invalid UUID format');

// API Request schemas
export const SearchIndicatorsRequestSchema = z.object({
  domains: z.array(DomainSchema).optional(),
  emails: z.array(EmailSchema).optional(),
  ips: z.array(IPSchema).optional(),
  orgName: z.string().min(1).max(255).optional(),
  timeRange: z
    .object({
      start: z.string().datetime('Invalid start date format'),
      end: z.string().datetime('Invalid end date format'),
    })
    .optional(),
  limit: z.number().int().min(1).max(1000).default(100).optional(),
  offset: z.number().int().min(0).default(0).optional(),
});

// Organization schemas
export const CreateOrganizationSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  legal_name: z.string().max(512, 'Legal name too long').optional(),
  primary_domain: DomainSchema.optional(),
  domains: z.array(DomainSchema).default([]),
  sector: z.string().max(128, 'Sector too long').optional(),
  country_code: z.string().length(2, 'Country code must be 2 characters').optional(),
  external_ref: z.string().max(255, 'External ref too long').optional(),
});

export const UpdateOrganizationSchema = CreateOrganizationSchema.partial();

// Source schemas
export const CreateSourceSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  source_type: z.enum([
    'STEALER_DUMP',
    'TELEGRAM',
    'BREACH_FEED',
    'PASTE_SITE',
    'MARKETPLACE',
    'OTHER',
  ]),
  locator: z.string().optional(),
  reliability: z.number().min(0).max(1).default(0.5),
  metadata: z.record(z.any()).default({}),
});

// MCP Tool schemas
export const MCPRiskScoreRequestSchema = z
  .object({
    orgName: z.string().min(1).optional(),
    orgId: UUIDSchema.optional(),
  })
  .refine((data) => data.orgName || data.orgId, {
    message: 'Either orgName or orgId must be provided',
  });

export const MCPGraphNeighborsRequestSchema = z.object({
  nodeType: z.enum(['organization', 'indicator', 'actor', 'campaign']),
  nodeId: UUIDSchema,
  depth: z.number().int().min(1).max(3).default(1),
});

export const MCPExposureBriefRequestSchema = z.object({
  orgId: UUIDSchema,
  timeRange: z
    .object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    })
    .optional(),
  format: z.enum(['json', 'html', 'markdown']).default('json'),
});

// Exposure API schemas
export const ExposureQuerySchema = z.object({
  period: z.enum(['DAY', 'WEEK', 'MONTH']).default('MONTH').optional(),
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
});

// Webhook schemas
export const CreateWebhookSchema = z.object({
  org_id: UUIDSchema.optional(),
  name: z.string().min(1).max(255),
  url: z.string().url('Invalid URL format'),
  secret: z.string().min(16, 'Secret must be at least 16 characters').optional(),
  events: z.array(z.string()).min(1, 'At least one event type required'),
  headers: z.record(z.string()).default({}),
  is_active: z.boolean().default(true),
  retry_count: z.number().int().min(0).max(10).default(3),
  timeout_seconds: z.number().int().min(1).max(60).default(10),
});

export const UpdateWebhookSchema = CreateWebhookSchema.partial();

