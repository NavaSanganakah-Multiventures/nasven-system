import type { D1Database } from "./types";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const MAX_OTP_ATTEMPTS = 5;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

export interface OtpRow {
  id: string;
  otp_hash: string;
  attempts: number;
  is_verified: number;
  expires_at: string;
}

export interface SessionRow {
  session_id: string;
  user_id: string;
  expires_at: string;
  email: string;
  full_name: string | null;
  role: string;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateOtp(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let otp = "";
  for (let i = 0; i < length; i++) otp += String(bytes[i] % 10);
  return otp;
}

export function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function upsertUser(
  db: D1Database,
  email: string,
): Promise<UserRow | null> {
  await db
    .prepare(
      `INSERT INTO users (id, email, is_verified, created_at, updated_at)
       VALUES (?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(email) DO UPDATE SET is_verified = 1, updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(crypto.randomUUID(), email)
    .run();

  return db
    .prepare("SELECT id, email, full_name, role FROM users WHERE email = ?")
    .bind(email)
    .first<UserRow>();
}

export async function createSession(
  db: D1Database,
  userId: string,
  ipAddress: string,
  userAgent: string,
): Promise<{ token: string; sessionId: string }> {
  const sessionId = crypto.randomUUID();
  const token = generateToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  await db
    .prepare(
      `INSERT INTO auth_sessions (session_id, user_id, token_hash, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(sessionId, userId, tokenHash, ipAddress || null, userAgent || null, expiresAt)
    .run();

  return { token, sessionId };
}
