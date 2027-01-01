import { env } from '../../core/config/env';
import { db } from '../../core/db/pool';
import type { DbQueryResult } from '../../core/adapters/db';

type Write = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export class PhoneConflict extends Error {
  constructor() { super('This phone number is already registered'); }
}

// Keep dependent writes on one connection. OTP delivery happens after commit.
export async function registerAtomically<T>(create: (query: Write) => Promise<T>): Promise<T> {
  try {
    if (db.isMock && env.NODE_ENV === 'test' && !env.USE_REAL_DB) return await create(db.query.bind(db));
    return await db.transaction(create);
  } catch (error) {
    const pg = error as { code?: string; constraint?: string };
    if (pg?.code === '23505') {
      switch (pg.constraint) {
        case 'users_email_key':
        case 'users_email_identity_v1':
          throw new Error('An account already exists with this email address');
        case 'users_phone_key':
        case 'users_phone_identity_v1':
          throw new PhoneConflict();
      }
    }
    throw error;
  }
}
