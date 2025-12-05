/**
 * Encryption Utilities
 * Encrypt/decrypt sensitive data (passwords, tokens) at rest
 * Uses AES-256-GCM for authenticated encryption
 */

import crypto from 'crypto';
import { config } from '@config';
import { logger } from './logger';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

interface SecurityConfig {
  encryptionKey: string;
  enableCredentialDecryption: boolean;
  credentialAccessRoles: string[];
}

// Get encryption key from environment
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length < 32) {
    throw new Error(
      'ENCRYPTION_KEY must be set and at least 32 characters long. ' +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  // Derive a 32-byte key using scrypt
  return crypto.scryptSync(key, 'darkwave-salt', 32);
}

/**
 * Encrypt sensitive data (passwords, tokens)
 * Returns format: iv:tag:encrypted
 */
export function encryptSensitiveData(plaintext: string): string {
  if (!plaintext) {
    logger.warn('Attempted to encrypt empty string');
    return '';
  }

  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const tag = cipher.getAuthTag();

    // Return: iv:tag:encrypted
    const result = `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;

    if (config.env === 'development') {
      logger.debug('Sensitive data encrypted successfully');
    }

    return result;
  } catch (error) {
    logger.error({ err: error }, 'Encryption failed');
    throw new Error('Failed to encrypt sensitive data');
  }
}

/**
 * Decrypt sensitive data
 */
export function decryptSensitiveData(encryptedData: string): string {
  if (!encryptedData) {
    logger.warn('Attempted to decrypt empty string');
    return '';
  }

  try {
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }

    const [ivHex, tagHex, encrypted] = parts;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    if (config.env === 'development') {
      logger.debug('Sensitive data decrypted successfully');
    }

    return decrypted;
  } catch (error) {
    logger.error({ err: error }, 'Decryption failed');
    throw new Error('Failed to decrypt sensitive data - data may be corrupted or key may be incorrect');
  }
}

/**
 * Hash password for storage (one-way, for user authentication)
 * Uses PBKDF2 with 100,000 iterations
 */
export function hashPassword(password: string): string {
  if (!password) {
    throw new Error('Password cannot be empty');
  }

  const salt = crypto.randomBytes(SALT_LENGTH);
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');

  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

/**
 * Verify password against hash
 */
export function verifyPassword(password: string, hash: string): boolean {
  if (!password || !hash) {
    return false;
  }

  try {
    const [saltHex, hashHex] = hash.split(':');
    if (!saltHex || !hashHex) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const hashBuffer = Buffer.from(hashHex, 'hex');

    const derivedHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');

    // Use timing-safe comparison to prevent timing attacks
    return crypto.timingSafeEqual(hashBuffer, derivedHash);
  } catch (error) {
    logger.error({ err: error }, 'Password verification failed');
    return false;
  }
}

/**
 * Check if a string is encrypted (has the iv:tag:encrypted format)
 */
export function isEncrypted(data: string): boolean {
  if (!data) return false;
  const parts = data.split(':');
  return parts.length === 3 && parts[0].length === 32 && parts[1].length === 32;
}

