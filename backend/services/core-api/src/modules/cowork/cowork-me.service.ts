/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork identity — the signed-in person's own profile.
 *
 * Cowork has no user store of its own (single login, Rule 02 §5.3). This reads
 * the central `users` row plus the active org membership named in the JWT, so
 * the workspace can greet the person and show who is signed in without
 * borrowing another product's extension profile.
 */

import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';

export interface CoworkMe {
  id: string;
  name: string;
  email: string;
  role: string | null;
  orgId: string | null;
  isSuperAdmin: boolean;
  joinedAt: string | null;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string | null;
  is_superadmin: boolean;
  created_at: Date | string | null;
}

interface MembershipRow {
  role: string;
  joined_at: Date | string | null;
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function getMe(user: {
  userId: string;
  email?: string;
  orgId?: string;
  role?: string;
}): Promise<CoworkMe> {
  const res = await db.query<UserRow>(
    `SELECT id, email, full_name, is_superadmin, created_at FROM users WHERE id = $1`,
    [user.userId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new CoworkError(404, 'NOT_FOUND', 'उपयोगकर्ता नहीं मिला');
  }

  let role = user.role ?? null;
  let joinedAt = iso(row.created_at);
  if (user.orgId) {
    const membership = await db.query<MembershipRow>(
      `SELECT role, joined_at FROM organization_members WHERE org_id = $1 AND user_id = $2`,
      [user.orgId, user.userId]
    );
    if (membership.rows[0]) {
      role = membership.rows[0].role;
      joinedAt = iso(membership.rows[0].joined_at) ?? joinedAt;
    }
  }

  return {
    id: row.id,
    name: row.full_name?.trim() || row.email.split('@')[0],
    email: row.email,
    role,
    orgId: user.orgId ?? null,
    isSuperAdmin: Boolean(row.is_superadmin),
    joinedAt,
  };
}
