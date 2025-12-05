/**
 * Credential Access Control
 * Manages secure access to decrypted credentials
 * Only authorized roles can decrypt credentials
 */

import { decryptSensitiveData } from './encryption';
import { query } from '@db/client';
import { logger } from './logger';
import { config } from '@config';

/**
 * Decrypt credential - only for authorized users/services
 * @param indicatorId - The indicator ID containing the credential
 * @param userRole - The role of the user requesting decryption
 * @returns Decrypted credential or null if not found/unauthorized
 */
export async function getDecryptedCredential(
  indicatorId: string,
  userRole: string
): Promise<{ email: string; password: string } | null> {
  // Check if user role is authorized
  if (!config.security.credentialAccessRoles.includes(userRole)) {
    logger.warn(
      { indicatorId, userRole, allowedRoles: config.security.credentialAccessRoles },
      'Unauthorized credential access attempt'
    );
    throw new Error('Insufficient permissions to decrypt credentials');
  }

  // Check if credential decryption is enabled
  if (!config.security.enableCredentialDecryption) {
    logger.warn({ indicatorId }, 'Credential decryption is disabled');
    throw new Error('Credential decryption is disabled');
  }

  try {
    const result = await query<{ metadata: string; indicator_type: string }>(
      `SELECT metadata, indicator_type 
       FROM indicators 
       WHERE id = $1 AND indicator_type = 'CREDENTIAL'`,
      [indicatorId]
    );

    if (result.rows.length === 0) {
      logger.debug({ indicatorId }, 'Credential indicator not found');
      return null;
    }

    const metadata = JSON.parse(result.rows[0].metadata || '{}');
    if (!metadata.password_encrypted) {
      logger.warn({ indicatorId }, 'Credential has no encrypted password');
      return null;
    }

    // Decrypt the password
    const password = decryptSensitiveData(metadata.password_encrypted);

    // Audit log - log all credential access
    logger.info(
      {
        indicatorId,
        userRole,
        email: metadata.email,
        hasPassword: !!password,
      },
      'Credential decrypted'
    );

    return {
      email: metadata.email || '',
      password,
    };
  } catch (error) {
    logger.error({ err: error, indicatorId, userRole }, 'Failed to decrypt credential');
    throw new Error('Failed to decrypt credential');
  }
}

/**
 * Check if a user role can access credentials
 */
export function canAccessCredentials(userRole: string): boolean {
  return config.security.credentialAccessRoles.includes(userRole);
}

