/**
 * Data Validation Utilities
 * Validates extracted indicators before storage
 */

import { logger } from './logger';

/**
 * Validate email address
 */
export function isValidEmail(email: string): boolean {
  // RFC 5322 compliant regex (simplified)
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  if (!email || email.length > 254) {
    return false;
  }

  // Check for common false positives
  const falsePositives = [
    'example.com',
    'test.com',
    'localhost',
    'domain.com',
    'email.com',
  ];

  const domain = email.split('@')[1]?.toLowerCase();
  if (domain && falsePositives.includes(domain)) {
    return false;
  }

  return emailRegex.test(email);
}

/**
 * Validate domain name
 */
export function isValidDomain(domain: string): boolean {
  if (!domain || domain.length > 253) {
    return false;
  }

  // Basic domain validation
  const domainRegex =
    /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

  // Skip common false positives
  const falsePositives = [
    'example.com',
    'test.com',
    'localhost',
    'domain.com',
    'example.org',
  ];

  const normalized = domain.toLowerCase().trim();
  if (falsePositives.includes(normalized)) {
    return false;
  }

  // Skip IP addresses
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(normalized)) {
    return false;
  }

  return domainRegex.test(normalized);
}

/**
 * Validate IP address
 */
export function isValidIP(ip: string): boolean {
  if (!ip) return false;

  // IPv4
  const ipv4Regex =
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // IPv6 (simplified)
  const ipv6Regex =
    /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;

  // Skip private/local IPs for now (can be configured)
  const privateIPs = [
    '127.0.0.1',
    'localhost',
    '0.0.0.0',
    '192.168.',
    '10.',
    '172.16.',
  ];

  if (privateIPs.some((prefix) => ip.startsWith(prefix))) {
    return false; // Or return true if you want to track private IPs
  }

  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

/**
 * Normalize email address
 */
export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/**
 * Normalize domain
 */
export function normalizeDomain(domain: string): string {
  let normalized = domain.toLowerCase().trim();

  // Remove protocol
  normalized = normalized.replace(/^https?:\/\//, '');

  // Remove www. prefix
  normalized = normalized.replace(/^www\./, '');

  // Remove trailing slash
  normalized = normalized.replace(/\/$/, '');

  // Remove path
  normalized = normalized.split('/')[0];

  return normalized;
}

/**
 * Extract domain from email
 */
export function extractDomainFromEmail(email: string): string | null {
  const match = email.match(/@(.+)$/);
  return match ? normalizeDomain(match[1]) : null;
}

/**
 * Check if domain is a common email provider (should be filtered)
 */
export function isEmailProvider(domain: string): boolean {
  const providers = [
    'gmail.com',
    'yahoo.com',
    'hotmail.com',
    'outlook.com',
    'aol.com',
    'icloud.com',
    'protonmail.com',
    'mail.com',
    'yandex.com',
    'qq.com',
  ];

  return providers.includes(domain.toLowerCase());
}

