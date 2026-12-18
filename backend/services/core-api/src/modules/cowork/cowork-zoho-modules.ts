/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books module registry for Cowork (data-only; split out of
 * cowork-zoho.ts to respect the Rule 12 file-size limit). Read paths and
 * formatters live in cowork-zoho.ts / cowork-zoho-reads.ts.
 */

/**
 * Read-only scopes for every Books module Cowork reads (items ride on
 * settings.READ). Zoho requires re-consent when scopes grow, so a
 * connection made with the older invoices-only scope must reconnect.
 */
export const ZOHO_BOOKS_SCOPE = [
  'ZohoBooks.contacts.READ',
  'ZohoBooks.settings.READ',
  'ZohoBooks.estimates.READ',
  'ZohoBooks.invoices.READ',
  'ZohoBooks.customerpayments.READ',
  'ZohoBooks.expenses.READ',
  'ZohoBooks.bills.READ',
  'ZohoBooks.salesorders.READ',
  'ZohoBooks.purchaseorders.READ',
  'ZohoBooks.banking.READ',
].join(',');

export interface ZohoBooksModuleConfig {
  /** Hindi label shown in UI/chat context. */
  label: string;
  /** API path under /books/v3. */
  path: string;
  /** JSON keys that may hold the list array (first hit wins). */
  listKeys: string[];
  /** JSON keys that may hold a single record (first hit wins). */
  detailKeys: string[];
  /** Human title field(s), tried in order. */
  titleKeys: string[];
  /** Secondary fields as [field, Hindi label] pairs. */
  metaKeys: Array<[string, string]>;
}

export const ZOHO_BOOKS_MODULES = {
  invoices: {
    label: 'इनवॉयस',
    path: 'invoices',
    listKeys: ['invoices'],
    detailKeys: ['invoice'],
    titleKeys: ['invoice_number'],
    metaKeys: [
      ['customer_name', 'ग्राहक'],
      ['total', 'कुल'],
      ['balance', 'शेष'],
      ['status', 'स्थिति'],
      ['date', 'दिनांक'],
    ],
  },
  contacts: {
    label: 'संपर्क (ग्राहक/विक्रेता)',
    path: 'contacts',
    listKeys: ['contacts'],
    detailKeys: ['contact'],
    titleKeys: ['contact_name'],
    metaKeys: [
      ['contact_type', 'प्रकार'],
      ['email', 'ईमेल'],
      ['outstanding_receivable_amount', 'प्राप्य शेष'],
      ['outstanding_payable_amount', 'देय शेष'],
      ['status', 'स्थिति'],
    ],
  },
  items: {
    label: 'मदें (items)',
    path: 'items',
    listKeys: ['items'],
    detailKeys: ['item'],
    titleKeys: ['name'],
    metaKeys: [
      ['rate', 'दर'],
      ['purchase_rate', 'खरीद दर'],
      ['status', 'स्थिति'],
      ['unit', 'इकाई'],
    ],
  },
  estimates: {
    label: 'अनुमान (estimates)',
    path: 'estimates',
    listKeys: ['estimates'],
    detailKeys: ['estimate'],
    titleKeys: ['estimate_number'],
    metaKeys: [
      ['customer_name', 'ग्राहक'],
      ['total', 'कुल'],
      ['status', 'स्थिति'],
      ['date', 'दिनांक'],
    ],
  },
  expenses: {
    label: 'खर्च',
    path: 'expenses',
    listKeys: ['expenses'],
    detailKeys: ['expense'],
    titleKeys: ['expense_number', 'reference_number'],
    metaKeys: [
      ['account_name', 'खाता'],
      ['total', 'कुल'],
      ['amount', 'राशि'],
      ['date', 'दिनांक'],
      ['status', 'स्थिति'],
    ],
  },
  bills: {
    label: 'बिल (vendor bills)',
    path: 'bills',
    listKeys: ['bills'],
    detailKeys: ['bill'],
    titleKeys: ['bill_number'],
    metaKeys: [
      ['vendor_name', 'विक्रेता'],
      ['total', 'कुल'],
      ['balance', 'शेष'],
      ['status', 'स्थिति'],
      ['date', 'दिनांक'],
    ],
  },
  customerpayments: {
    label: 'ग्राहक भुगतान',
    path: 'customerpayments',
    listKeys: ['customer_payments', 'payments'],
    detailKeys: ['payment'],
    titleKeys: ['payment_number'],
    metaKeys: [
      ['customer_name', 'ग्राहक'],
      ['amount', 'राशि'],
      ['date', 'दिनांक'],
      ['payment_mode', 'माध्यम'],
    ],
  },
  salesorders: {
    label: 'बिक्री आदेश',
    path: 'salesorders',
    listKeys: ['sales_orders'],
    detailKeys: ['salesorder'],
    titleKeys: ['salesorder_number'],
    metaKeys: [
      ['customer_name', 'ग्राहक'],
      ['total', 'कुल'],
      ['status', 'स्थिति'],
      ['date', 'दिनांक'],
    ],
  },
  purchaseorders: {
    label: 'खरीद आदेश',
    path: 'purchaseorders',
    listKeys: ['purchase_orders'],
    detailKeys: ['purchaseorder'],
    titleKeys: ['purchaseorder_number'],
    metaKeys: [
      ['vendor_name', 'विक्रेता'],
      ['total', 'कुल'],
      ['status', 'स्थिति'],
      ['date', 'दिनांक'],
    ],
  },
  bankaccounts: {
    label: 'बैंक खाते',
    path: 'bankaccounts',
    listKeys: ['bank_accounts'],
    detailKeys: ['bank_account'],
    titleKeys: ['account_name'],
    metaKeys: [
      ['account_type', 'प्रकार'],
      ['balance', 'शेष'],
      ['currency_code', 'मुद्रा'],
    ],
  },
} as const satisfies Record<string, ZohoBooksModuleConfig>;

export type ZohoBooksModule = keyof typeof ZOHO_BOOKS_MODULES;

export function isZohoBooksModule(value: string): value is ZohoBooksModule {
  return Object.prototype.hasOwnProperty.call(ZOHO_BOOKS_MODULES, value);
}
