/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Admin-console access guard.
 *
 * The admin console used the public `/api/v1/auth/login` endpoint and only
 * checked `isSuperAdmin` in the browser. A normal account therefore received a
 * real session before the UI rejected it, and a 2FA-enabled normal account was
 * even sent a valid OTP challenge. Every admin auth path now asks the server
 * this question first and refuses before any session or OTP is created.
 */

import { db } from '../../core/db/pool';

export class AdminAccessError extends Error {
  constructor() {
    super('This account is not authorised for the admin console.');
    this.name = 'AdminAccessError';
  }
}

export async function assertSuperAdminUser(userId: string): Promise<void> {
  const res = await db.query('SELECT is_superadmin FROM users WHERE id = $1', [userId]);
  if (res.rows[0]?.is_superadmin !== true) throw new AdminAccessError();
}
