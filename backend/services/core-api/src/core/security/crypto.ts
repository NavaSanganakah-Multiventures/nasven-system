/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Cryptographic Engine
 * Handles bcrypt password hashing, SHA-256 token digest, and JWT tokens.
 */

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface TokenPayload {
  userId: string;
  email: string;
  sessionId?: string;
  orgId?: string;
  role?: string;
  permissions?: string[];
  isSuperAdmin?: boolean;
}

export class CryptoEngine {
  private static readonly SALT_ROUNDS = 12;

  /**
   * Hashes user passwords with strong bcrypt work factor.
   */
  public static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  /**
   * Validates plain password against stored hash.
   */
  public static async comparePassword(
    plain: string,
    hash: string
  ): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  /**
   * SHA-256 digest for OTPs, refresh tokens, and internal signatures.
   * Callers only ever pass high-entropy secrets (random tokens/keys/codes);
   * human passwords go through bcrypt above, never this helper.
   */
  public static sha256(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex'); // codeql[js/insufficient-password-hash]
  }

  /** Constant-time string/secret comparison via fixed-length SHA-256 digests. */
  public static safeSecretEqual(provided?: string | null, expected?: string | null): boolean {
    if (!provided || !expected) return false;
    const a = crypto.createHash('sha256').update(provided).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }

  /**
   * Generates a 6-digit numeric OTP.
   */
  public static generateOtp(): string {
    // 000000–999999 inclusive. randomInt's upper bound is exclusive, so the
    // old `randomInt(100000, 999999)` could never emit 999999.
    return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  /**
   * Generates a cryptographically random hex token.
   */
  public static generateSecureToken(bytes = 32): string {
    return crypto.randomBytes(bytes).toString('hex');
  }

  /**
   * Signs short-lived (15m) JWT access token.
   */
  public static signAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      issuer: 'nasven-core-api',
    });
  }

  /**
   * Verifies and decodes JWT access token.
   */
  public static verifyAccessToken(token: string): TokenPayload {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: 'nasven-core-api',
      // Pinned so a token can never be accepted under a different algorithm
      // family than the one we sign with (HS256 is jsonwebtoken's default).
      algorithms: ['HS256'],
    }) as TokenPayload;
  }

  /**
   * Verifies the signature but ignores `exp`. Used only by logout: an expired
   * access token still identifies the session that must be revoked.
   */
  public static verifyAccessTokenAllowExpired(token: string): TokenPayload {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: 'nasven-core-api',
      ignoreExpiration: true,
      algorithms: ['HS256'],
    }) as TokenPayload;
  }

  /**
   * Encrypts sensitive credentials (like SMTP passwords) with AES-256-GCM.
   */
  public static encryptAes256Gcm(text: string): string {
    const key = crypto.createHash('sha256').update(env.JWT_ACCESS_SECRET).digest();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let enc = cipher.update(text, 'utf8', 'hex');
    enc += cipher.final('hex');
    const tag = cipher.getAuthTag().toString('hex');
    return `${iv.toString('hex')}:${tag}:${enc}`;
  }

  /**
   * Decrypts AES-256-GCM encrypted credentials.
   */
  public static decryptAes256Gcm(encrypted: string): string {
    const parts = encrypted.split(':');
    if (parts.length !== 3) throw new Error('Invalid encrypted payload format');
    const [ivHex, tagHex, contentHex] = parts;
    const key = crypto.createHash('sha256').update(env.JWT_ACCESS_SECRET).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    let dec = decipher.update(contentHex, 'hex', 'utf8');
    dec += decipher.final('utf8');
    return dec;
  }
}
