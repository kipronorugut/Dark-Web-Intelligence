/**
 * Organization Resolution Service
 * Maps domains to organizations with enrichment
 */

import { logger } from '@utils/logger';
import { query } from '@db/client';
import { extractDomainFromEmail, normalizeDomain } from '@utils/validators';
import type { Organization } from '@types';

/**
 * Resolve organization from domain
 */
export async function resolveOrganizationFromDomain(
  domain: string
): Promise<Organization | null> {
  const normalized = normalizeDomain(domain);

  // Direct match on primary domain
  let result = await query<Organization>(
    `SELECT * FROM organizations
     WHERE primary_domain = $1 AND is_active = TRUE
     LIMIT 1`,
    [normalized]
  );

  if (result.rows.length > 0) {
    return result.rows[0];
  }

  // Match in domains array
  result = await query<Organization>(
    `SELECT * FROM organizations
     WHERE $1 = ANY(domains) AND is_active = TRUE
     LIMIT 1`,
    [normalized]
  );

  if (result.rows.length > 0) {
    return result.rows[0];
  }

  // Try parent domain (e.g., subdomain.example.com -> example.com)
  const parts = normalized.split('.');
  if (parts.length > 2) {
    const parentDomain = parts.slice(-2).join('.');
    result = await query<Organization>(
      `SELECT * FROM organizations
       WHERE (primary_domain = $1 OR $1 = ANY(domains)) AND is_active = TRUE
       LIMIT 1`,
      [parentDomain]
    );

    if (result.rows.length > 0) {
      return result.rows[0];
    }
  }

  return null;
}

/**
 * Resolve organization from email
 */
export async function resolveOrganizationFromEmail(
  email: string
): Promise<Organization | null> {
  const domain = extractDomainFromEmail(email);
  if (!domain) {
    return null;
  }

  return resolveOrganizationFromDomain(domain);
}

/**
 * Auto-create organization from domain (if enabled)
 */
export async function autoCreateOrganization(
  domain: string,
  metadata?: {
    name?: string;
    sector?: string;
    country_code?: string;
  }
): Promise<Organization> {
  const normalized = normalizeDomain(domain);

  // Extract organization name from domain
  const name = metadata?.name || normalized.split('.')[0].charAt(0).toUpperCase() + normalized.split('.')[0].slice(1);

  logger.info({ domain: normalized, name }, 'Auto-creating organization');

  const result = await query<Organization>(
    `INSERT INTO organizations (name, primary_domain, domains, sector, country_code)
     VALUES ($1, $2, ARRAY[$2], $3, $4)
     RETURNING *`,
    [name, normalized, metadata?.sector, metadata?.country_code]
  );

  return result.rows[0];
}

/**
 * Enrich organization with external data
 * TODO: Integrate with WHOIS, company databases, etc.
 */
export async function enrichOrganizationData(
  org: Organization
): Promise<Partial<Organization>> {
  const updates: Partial<Organization> = {};

  // TODO: WHOIS lookup
  // TODO: Company database lookup (Clearbit, FullContact, etc.)
  // TODO: Sector classification
  // TODO: Country detection

  logger.debug({ orgId: org.id }, 'Organization enrichment (placeholder)');

  return updates;
}

