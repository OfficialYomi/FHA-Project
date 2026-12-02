import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ensure 32-byte key for AES-256-GCM
const rawSecret = process.env.MASTER_ENCRYPTION_KEY || 'fha-master-secret-key-32bytes-for-aes-2026';
const ENCRYPTION_KEY = crypto.createHash('sha256').update(rawSecret).digest(); // Exactly 32 bytes

export interface EncryptedPayload {
  encryptedValue: string;
  iv: string;
  authTag: string;
  maskedValue: string;
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 8) return '••••••••';
  const prefix = value.substring(0, 4);
  const suffix = value.substring(value.length - 4);
  return `${prefix}••••••••${suffix}`;
}

export function encryptSecret(plainText: string): EncryptedPayload {
  const iv = crypto.randomBytes(12); // Recommended 12 bytes for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    encryptedValue: encrypted,
    iv: iv.toString('hex'),
    authTag,
    maskedValue: maskSecret(plainText)
  };
}

export function decryptSecret(encryptedHex: string, ivHex: string, authTagHex: string): string {
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    console.error('Decryption failed for secret:', error);
    throw new Error('Failed to decrypt credential. Key or payload may be corrupt.');
  }
}

export function encrypt(plainText: string): string {
  const payload = encryptSecret(plainText);
  return `${payload.iv}:${payload.authTag}:${payload.encryptedValue}`;
}

export function decrypt(formattedCipher: string): string {
  if (!formattedCipher) return '';
  const parts = formattedCipher.split(':');
  if (parts.length === 3) {
    const [iv, authTag, encryptedHex] = parts;
    return decryptSecret(encryptedHex, iv, authTag);
  }
  return formattedCipher;
}
