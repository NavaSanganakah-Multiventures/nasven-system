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
   */
  public static sha256(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generates a 6-digit numeric OTP.
   */
  public static generateOtp(): string {
    return crypto.randomInt(100000, 999999).toString();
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
    }) as TokenPayload;
  }
}
