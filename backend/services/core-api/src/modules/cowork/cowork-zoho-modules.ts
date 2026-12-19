/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books module registry for Cowork (data-only; split out of
 * cowork-zoho.ts to respect the Rule 12 file-size limit). Read paths and
 * formatters live in cowork-zoho.ts / cowork-zoho-reads.ts.
 */

/**
 * Full-access (ALL) scopes for every documented Zoho Books module family.
 * Write operations are never executed silently: app-level edits go through
 * the user Allow/Deny approval flow (cowork-approvals), and existing
 * connections must re-consent (prompt=consent) to grant the grown scopes.
 * Taxes/GST configuration rides on settings; items too.
 */
export const ZOHO_BOOKS_SCOPE = [
  'ZohoBooks.contacts.ALL',
  'ZohoBooks.settings.ALL',
  'ZohoBooks.estimates.ALL',
  'ZohoBooks.invoices.ALL',
  'ZohoBooks.customerpayments.ALL',
  'ZohoBooks.creditnotes.ALL',
  'ZohoBooks.projects.ALL',
  'ZohoBooks.expenses.ALL',
  'ZohoBooks.salesorders.ALL',
  'ZohoBooks.purchaseorders.ALL',
  'ZohoBooks.bills.ALL',
  'ZohoBooks.debitnotes.ALL',
  'ZohoBooks.vendorpayments.ALL',
  'ZohoBooks.banking.ALL',
  'ZohoBooks.accountants.ALL',
].join(',');

/** True when a stored grant already covers every required ALL scope. */
export function zohoScopesSatisfied(granted: string | null | undefined): boolean {
  if (!granted) return false;
  const have = new Set(granted.split(/[\s,]+/).filter(Boolean));
  return ZOHO_BOOKS_SCOPE.split(',').every((scope) => have.has(scope));
}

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
  taxes: {
    label: 'कर (taxes)',
    path: 'settings/taxes',
    listKeys: ['taxes'],
    detailKeys: ['tax'],
    titleKeys: ['tax_name'],
    metaKeys: [
      ['tax_percentage', 'दर %'],
      ['status', 'स्थिति'],
    ],
  },
} as const satisfies Record<string, ZohoBooksModuleConfig>;

export type ZohoBooksModule = keyof typeof ZOHO_BOOKS_MODULES;

export function isZohoBooksModule(value: string): value is ZohoBooksModule {
  return Object.prototype.hasOwnProperty.call(ZOHO_BOOKS_MODULES, value);
}
