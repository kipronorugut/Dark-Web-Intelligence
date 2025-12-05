/**
 * Encryption Utility Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  encryptSensitiveData,
  decryptSensitiveData,
  hashPassword,
  verifyPassword,
  isEncrypted,
} from '@utils/encryption';

describe('Encryption Utilities', () => {
  beforeEach(() => {
    // Ensure encryption key is set
    process.env.ENCRYPTION_KEY = 'test-encryption-key-32-characters-minimum';
  });

  describe('encryptSensitiveData / decryptSensitiveData', () => {
    it('should encrypt and decrypt sensitive data', () => {
      const plaintext = 'my-secret-password';
      const encrypted = encryptSensitiveData(plaintext);

      expect(encrypted).toBeTruthy();
      expect(encrypted).not.toBe(plaintext);
      expect(encrypted.split(':')).toHaveLength(3); // iv:tag:encrypted

      const decrypted = decryptSensitiveData(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('should return empty string for empty input', () => {
      expect(encryptSensitiveData('')).toBe('');
      expect(decryptSensitiveData('')).toBe('');
    });

    it('should throw error for invalid encrypted format', () => {
      expect(() => decryptSensitiveData('invalid-format')).toThrow();
    });

    it('should produce different encrypted values for same input', () => {
      const plaintext = 'same-password';
      const encrypted1 = encryptSensitiveData(plaintext);
      const encrypted2 = encryptSensitiveData(plaintext);

      // Should be different due to random IV
      expect(encrypted1).not.toBe(encrypted2);

      // But both should decrypt to same value
      expect(decryptSensitiveData(encrypted1)).toBe(plaintext);
      expect(decryptSensitiveData(encrypted2)).toBe(plaintext);
    });
  });

  describe('hashPassword / verifyPassword', () => {
    it('should hash and verify passwords', async () => {
      const password = 'my-password';
      const hash = hashPassword(password);

      expect(hash).toBeTruthy();
      expect(hash).not.toBe(password);
      expect(hash.split(':')).toHaveLength(2); // salt:hash

      const isValid = verifyPassword(password, hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect passwords', () => {
      const password = 'my-password';
      const hash = hashPassword(password);

      const isValid = verifyPassword('wrong-password', hash);
      expect(isValid).toBe(false);
    });

    it('should return false for invalid hash format', () => {
      expect(verifyPassword('password', 'invalid')).toBe(false);
      expect(verifyPassword('password', '')).toBe(false);
    });
  });

  describe('isEncrypted', () => {
    it('should detect encrypted data', () => {
      const plaintext = 'my-secret';
      const encrypted = encryptSensitiveData(plaintext);

      expect(isEncrypted(encrypted)).toBe(true);
      expect(isEncrypted(plaintext)).toBe(false);
      expect(isEncrypted('')).toBe(false);
    });
  });
});

