/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Chart of Accounts Service
 */

import { db } from '../../core/db/pool';
import { ACCOUNT_CODES } from './books.ledger.service';

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface LedgerAccount {
  id: string;
  org_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  account_group: string | null;
  is_system: boolean;
  is_active: boolean;
  opening_balance: string | number;
  created_at: string;
}

export interface CreateAccountInput {
  code: string;
  name: string;
  accountType: AccountType;
  accountGroup?: string;
  openingBalance?: number;
}

/** The 15 system accounts every organisation must own. */
export const SYSTEM_ACCOUNTS: Array<{
  code: string;
  name: string;
  account_type: AccountType;
  account_group: string;
}> = [
  { code: ACCOUNT_CODES.ACCOUNTS_RECEIVABLE, name: 'Accounts Receivable', account_type: 'ASSET', account_group: 'Current Assets' },
  { code: ACCOUNT_CODES.BANK, name: 'Bank Account', account_type: 'ASSET', account_group: 'Current Assets' },
  { code: ACCOUNT_CODES.CASH, name: 'Cash in Hand', account_type: 'ASSET', account_group: 'Current Assets' },
  { code: ACCOUNT_CODES.INPUT_GST, name: 'Input GST Credit', account_type: 'ASSET', account_group: 'Current Assets' },
  { code: ACCOUNT_CODES.ACCOUNTS_PAYABLE, name: 'Accounts Payable', account_type: 'LIABILITY', account_group: 'Current Liabilities' },
  { code: ACCOUNT_CODES.OUTPUT_GST, name: 'Output GST Payable', account_type: 'LIABILITY', account_group: 'Current Liabilities' },
  { code: ACCOUNT_CODES.EQUITY, name: 'Owner Equity', account_type: 'EQUITY', account_group: 'Equity' },
  { code: ACCOUNT_CODES.SALES, name: 'Sales Revenue', account_type: 'INCOME', account_group: 'Direct Income' },
  { code: ACCOUNT_CODES.OTHER_INCOME, name: 'Other Income', account_type: 'INCOME', account_group: 'Indirect Income' },
  { code: ACCOUNT_CODES.COGS, name: 'Cost of Goods Sold', account_type: 'EXPENSE', account_group: 'Direct Expense' },
  { code: '5100', name: 'Salaries and Wages', account_type: 'EXPENSE', account_group: 'Indirect Expense' },
  { code: '5200', name: 'Rent', account_type: 'EXPENSE', account_group: 'Indirect Expense' },
  { code: '5300', name: 'Professional Fees', account_type: 'EXPENSE', account_group: 'Indirect Expense' },
  { code: '5900', name: 'General Expenses', account_type: 'EXPENSE', account_group: 'Indirect Expense' },
  { code: ACCOUNT_CODES.DISCOUNT_ALLOWED, name: 'Discount Allowed', account_type: 'EXPENSE', account_group: 'Indirect Expense' },
];

/**
 * Ensures the organisation owns the full system chart of accounts.
 * Idempotent and safe to call on every request path that needs the ledger.
 */
export async function ensureSystemAccounts(orgId: string): Promise<void> {
  const values: any[] = [];
  const placeholders: string[] = [];
  SYSTEM_ACCOUNTS.forEach((account, index) => {
    const base = index * 6;
    placeholders.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, TRUE, $${base + 6}::numeric)`
    );
    values.push(orgId, account.code, account.name, account.account_type, account.account_group, 0);
  });

  await db.query(
    `INSERT INTO books_accounts (org_id, code, name, account_type, account_group, is_system, opening_balance)
     VALUES ${placeholders.join(', ')}
     ON CONFLICT (org_id, code) DO NOTHING`,
    values
  );
}

export async function listAccounts(orgId: string): Promise<LedgerAccount[]> {
  await ensureSystemAccounts(orgId);
  const res = await db.query(
    `SELECT * FROM books_accounts
      WHERE org_id = $1 AND is_active = TRUE
      ORDER BY code ASC`,
    [orgId]
  );
  return res.rows as LedgerAccount[];
}

export async function createAccount(orgId: string, input: CreateAccountInput): Promise<LedgerAccount> {
  const code = String(input.code || '').trim();
  const name = String(input.name || '').trim();
  if (!code || !name) {
    throw new Error('ACCOUNT_INVALID: code and name are required');
  }
  const allowed: AccountType[] = ['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'];
  if (!allowed.includes(input.accountType)) {
    throw new Error('ACCOUNT_INVALID: unsupported account type');
  }

  const res = await db.query(
    `INSERT INTO books_accounts (org_id, code, name, account_type, account_group, opening_balance)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (org_id, code) DO UPDATE
       SET name = EXCLUDED.name,
           account_type = EXCLUDED.account_type,
           account_group = EXCLUDED.account_group,
           updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      orgId,
      code,
      name,
      input.accountType,
      input.accountGroup || null,
      Number(input.openingBalance || 0),
    ]
  );
  return res.rows[0] as LedgerAccount;
}

/** Deactivates an account. System accounts can never be deactivated. */
export async function deactivateAccount(orgId: string, codeOrId: string): Promise<boolean> {
  const res = await db.query(
    `UPDATE books_accounts
        SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE org_id = $1
        AND (code = $2 OR id::text = $2)
        AND is_system = FALSE
      RETURNING id`,
    [orgId, codeOrId]
  );
  return res.rows.length > 0;
}
