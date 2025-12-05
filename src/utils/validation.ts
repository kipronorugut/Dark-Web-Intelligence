/**
 * Validation Schemas
 * Zod schemas for request validation
 */

import { z } from 'zod';
import { ValidationError } from './errors';
import { logger } from './logger';

/**
 * UUID validation
 */
export const uuidSchema = z.string().uuid('Invalid UUID format');

/**
 * Email validation
 */
export const emailSchema = z
  .string()
  .email('Invalid email format')
  .max(254, 'Email too long')
  .toLowerCase()
  .trim();

/**
 * Domain validation
 */
export const domainSchema = z
  .string()
  .min(1, 'Domain required')
  .max(253, 'Domain too long')
  .regex(
    /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/,
    'Invalid domain format'
  )
  .toLowerCase()
  .trim();

/**
 * IP address validation
 */
export const ipSchema = z
  .string()
  .regex(
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
    'Invalid IP address format'
  );

/**
 * Organization schemas
 */
export const createOrgSchema = z.object({
  name: z.string().min(1, 'Name required').max(255, 'Name too long').trim(),
  legal_name: z.string().max(255, 'Legal name too long').trim().optional(),
  primary_domain: domainSchema.optional(),
  domains: z.array(domainSchema).default([]),
  sector: z.string().max(100, 'Sector too long').trim().optional(),
  country_code: z.string().length(2, 'Country code must be 2 characters').transform((val) => val.toUpperCase()).optional(),
  external_ref: z.string().max(255, 'External ref too long').trim().optional(),
});

export const updateOrgSchema = createOrgSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

export const orgParamsSchema = z.object({
  id: uuidSchema,
});

/**
 * Indicator search schemas
 */
export const indicatorSearchSchema = z.object({
  domains: z
    .string()
    .transform((val) => val.split(',').map((d) => d.trim()).filter(Boolean))
    .pipe(z.array(domainSchema))
    .optional(),
  emails: z
    .string()
    .transform((val) => val.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))
    .pipe(z.array(emailSchema))
    .optional(),
  ips: z
    .string()
    .transform((val) => val.split(',').map((ip) => ip.trim()).filter(Boolean))
    .pipe(z.array(ipSchema))
    .optional(),
  orgName: z.string().min(1, 'Organization name required').max(255).trim().optional(),
  start: z.string().datetime('Invalid start date format').optional(),
  end: z.string().datetime('Invalid end date format').optional(),
  limit: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().min(1).max(1000))
    .default('100'),
  offset: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().min(0))
    .default('0'),
});

/**
 * Auth schemas
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().optional(),
  api_key: z.string().optional(),
}).refine(
  (data) => {
    // In development, allow email-only (password will be accepted even if empty)
    // In production, require either password or api_key
    if (process.env.NODE_ENV === 'development') {
      return true; // Allow email-only in dev
    }
    // Check if password or api_key is provided and not empty
    const hasPassword = data.password && data.password.trim().length > 0;
    const hasApiKey = data.api_key && data.api_key.trim().length > 0;
    return hasPassword || hasApiKey;
  },
  'Either password or api_key must be provided'
);

export const createTokenSchema = z.object({
  email: emailSchema,
  role: z.enum(['admin', 'analyst', 'viewer']).default('viewer'),
  org_id: uuidSchema.optional(),
});

/**
 * Exposure query schemas
 */
export const exposureQuerySchema = z.object({
  period: z.enum(['DAY', 'WEEK', 'MONTH']).default('MONTH'),
  start: z.string().datetime('Invalid start date format').optional(),
  end: z.string().datetime('Invalid end date format').optional(),
});

/**
 * Validate data against schema
 */
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const details = error.errors.reduce((acc, err) => {
        const path = err.path.join('.');
        acc[path] = err.message;
        return acc;
      }, {} as Record<string, string>);

      if (process.env.NODE_ENV === 'development') {
        logger.debug({ error: error.errors, data }, 'Validation failed');
      }

      throw new ValidationError('Validation failed', details);
    }
    throw error;
  }
}

/**
 * Safe parse - returns result instead of throwing
 */
export function safeParse<T>(schema: z.ZodSchema<T>, data: unknown): {
  success: boolean;
  data?: T;
  error?: z.ZodError;
} {
  const result = schema.safeParse(data);
  return result;
}

