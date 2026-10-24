/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * In-House Authentication Service
 * 100% Custom Authentication, Password Hashing, Session Management
 */

import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';

// In-memory fallback stores for testing & resilient boot
const memUsers = new Map<string, any>();
const memSessions = new Map<string, any>();
const memOtps = new Map<string, any>();

export class AuthService {
  public static async register(params: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    orgName?: string;
  }) {
    const emailNorm = params.email.toLowerCase().trim();
    const existing = memUsers.get(emailNorm);
    if (existing) {
      throw new Error('User already exists with this email');
    }

    const passwordHash = await CryptoEngine.hashPassword(params.password);
    const userId = `usr_${CryptoEngine.generateSecureToken(8)}`;
    const orgId = `org_${CryptoEngine.generateSecureToken(8)}`;

    const newUser = {
      id: userId,
      email: emailNorm,
      fullName: params.fullName,
      phone: params.phone,
      passwordHash,
      orgId,
      orgName: params.orgName || 'Default Workspace',
      role: 'OWNER',
      permissions: ['*'],
      createdAt: new Date().toISOString(),
    };

    memUsers.set(emailNorm, newUser);

    // Generate tokens
    const accessToken = CryptoEngine.signAccessToken({
      userId,
      email: emailNorm,
      orgId,
      role: 'OWNER',
      permissions: ['*'],
    });

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);

    memSessions.set(refreshHash, {
      userId,
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    });

    return {
      user: {
        id: userId,
        email: emailNorm,
        fullName: params.fullName,
        orgId,
        role: 'OWNER',
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        expiresIn: '15m',
      },
    };
  }

  public static async login(email: string, passwordPlain: string) {
    const user = memUsers.get(email.toLowerCase().trim());
    if (!user) {
      throw new Error('Invalid email or password');
    }

    const isValid = await CryptoEngine.comparePassword(
      passwordPlain,
      user.passwordHash
    );
    if (!isValid) {
      throw new Error('Invalid email or password');
    }

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      orgId: user.orgId,
      role: user.role,
      permissions: user.permissions,
    });

    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);

    memSessions.set(refreshHash, {
      userId: user.id,
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        orgId: user.orgId,
        role: user.role,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        expiresIn: '15m',
      },
    };
  }

  public static async refreshAccessToken(rawRefreshToken: string) {
    const refreshHash = CryptoEngine.sha256(rawRefreshToken);
    const session = memSessions.get(refreshHash);

    if (!session || new Date(session.expiresAt) < new Date()) {
      throw new Error('Invalid or expired refresh token');
    }

    // Find user
    const user = Array.from(memUsers.values()).find(
      (u) => u.id === session.userId
    );
    if (!user) {
      throw new Error('User not found');
    }

    const newAccessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      orgId: user.orgId,
      role: user.role,
      permissions: user.permissions,
    });

    return {
      accessToken: newAccessToken,
      expiresIn: '15m',
    };
  }

  public static async generateOtp(identifier: string, purpose: string) {
    const otp = CryptoEngine.generateOtp();
    const otpHash = CryptoEngine.sha256(otp);

    memOtps.set(`${identifier}_${purpose}`, {
      otpHash,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
    });

    return { otp, expiresInMinutes: 10 };
  }

  public static async verifyOtp(
    identifier: string,
    purpose: string,
    inputOtp: string
  ): Promise<boolean> {
    const key = `${identifier}_${purpose}`;
    const record = memOtps.get(key);
    if (!record || record.expiresAt < Date.now()) {
      return false;
    }

    const inputHash = CryptoEngine.sha256(inputOtp);
    if (inputHash === record.otpHash) {
      memOtps.delete(key);
      return true;
    }
    return false;
  }
}
