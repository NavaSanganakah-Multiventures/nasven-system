/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Masters Controller (Accounts, Items, Credit Notes)
 */

import { Context } from 'hono';
import {
  createAccount,
  deactivateAccount,
  listAccounts,
} from './books.accounts.service';
import {
  createItem,
  deactivateItem,
  listItems,
} from './books.items.service';
import { createCreditNote, listCreditNotes } from './books.credit-notes.service';

function orgIdOf(c: Context): string {
  return (c.get('orgId') as string) || (c.get('user') as any)?.orgId;
}

function fail(c: Context, err: any) {
  const message = String(err?.message || 'Unexpected error');
  const code = message.split(':')[0] || 'BOOKS_ERROR';
  const known = [
    'ACCOUNT_INVALID',
    'ITEM_INVALID',
    'CREDIT_NOTE_INVALID',
    'LEDGER_UNBALANCED',
    'LEDGER_INVALID_LINE',
    'LEDGER_ACCOUNT_MISSING',
    'BOOKS_SERIES_UNAVAILABLE',
  ];
  const status = known.includes(code) ? 400 : 500;
  return c.json({ success: false, error: { code, message } }, status as any);
}

export class BooksMastersController {
  // ---------------------------------------------------------------- accounts
  public static async listAccounts(c: Context) {
    try {
      const accounts = await listAccounts(orgIdOf(c));
      return c.json({ success: true, data: { total: accounts.length, accounts } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createAccount(c: Context) {
    try {
      const body = await c.req.json();
      const account = await createAccount(orgIdOf(c), {
        code: body.code,
        name: body.name,
        accountType: body.accountType,
        accountGroup: body.accountGroup,
        openingBalance: body.openingBalance,
      });
      return c.json({ success: true, data: account }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async deactivateAccount(c: Context) {
    try {
      const removed = await deactivateAccount(orgIdOf(c), c.req.param('code') ?? '');
      if (!removed) {
        return c.json(
          { success: false, error: { code: 'ACCOUNT_PROTECTED', message: 'System accounts cannot be deactivated.' } },
          400
        );
      }
      return c.json({ success: true, data: { deactivated: true } });
    } catch (err) {
      return fail(c, err);
    }
  }

  // ------------------------------------------------------------------- items
  public static async listItems(c: Context) {
    try {
      const items = await listItems(orgIdOf(c), c.req.query('q'));
      return c.json({ success: true, data: { total: items.length, items } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createItem(c: Context) {
    try {
      const body = await c.req.json();
      const item = await createItem(orgIdOf(c), {
        name: body.name,
        sku: body.sku,
        hsnSac: body.hsnSac,
        uom: body.uom,
        rate: body.rate,
        gstRate: body.gstRate,
        cessRate: body.cessRate,
        isService: body.isService,
      });
      return c.json({ success: true, data: item }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async deactivateItem(c: Context) {
    try {
      const removed = await deactivateItem(orgIdOf(c), c.req.param('id') ?? '');
      if (!removed) {
        return c.json(
          { success: false, error: { code: 'ITEM_NOT_FOUND', message: 'Item not found for this organisation.' } },
          404
        );
      }
      return c.json({ success: true, data: { deactivated: true } });
    } catch (err) {
      return fail(c, err);
    }
  }

  // ------------------------------------------------------------ credit notes
  public static async listCreditNotes(c: Context) {
    try {
      const notes = await listCreditNotes(orgIdOf(c), Number(c.req.query('limit') || 100));
      return c.json({ success: true, data: { total: notes.length, creditNotes: notes } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async createCreditNote(c: Context) {
    try {
      const body = await c.req.json();
      const note = await createCreditNote(orgIdOf(c), {
        invoiceId: body.invoiceId,
        reason: body.reason,
        noteDate: body.noteDate,
        lines: body.lines,
        fullCredit: body.fullCredit,
      });
      return c.json({ success: true, data: note }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }
}
