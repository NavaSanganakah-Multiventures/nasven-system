import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookOpenCheck,
  FileMinus2,
  Hourglass,
  LayoutDashboard,
  KeyRound,
  Package,
  Receipt,
  ReceiptText,
  Scale,
  Settings,
  Truck,
  Users,
  WalletCards,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  caption: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [{ href: '/', label: 'Dashboard', caption: 'Command centre', icon: LayoutDashboard }],
  },
  {
    label: 'Sales',
    items: [
      { href: '/invoices', label: 'Invoices', caption: 'GST register', icon: ReceiptText },
      { href: '/customers', label: 'Customers', caption: 'Account directory', icon: Users },
      { href: '/payments', label: 'Payments', caption: 'Settled receipts', icon: WalletCards },
      { href: '/credit-notes', label: 'Credit notes', caption: 'Sales returns', icon: FileMinus2 },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/receivables', label: 'Receivables', caption: 'Open balances', icon: Hourglass },
      { href: '/reports', label: 'Reports', caption: 'GST & ageing', icon: BarChart3 },
      { href: '/financials', label: 'Financials', caption: 'Trial balance, P&L', icon: Scale },
      { href: '/accounts', label: 'Chart of accounts', caption: 'Ledger heads', icon: BookOpenCheck },
    ],
  },
  {
    label: 'Purchases',
    items: [
      { href: '/purchases', label: 'Purchase bills', caption: 'Vendors & ITC', icon: Truck },
      { href: '/expenses', label: 'Expenses', caption: 'Spending register', icon: Receipt },
    ],
  },
  {
    label: 'Masters',
    items: [
      { href: '/items', label: 'Items', caption: 'HSN & GST rates', icon: Package },
      { href: '/gst-connect', label: 'GST API', caption: 'e-Invoice keys', icon: KeyRound },
    ],
  },
  {
    label: 'System',
    items: [{ href: '/settings', label: 'Settings', caption: 'Workspace & API', icon: Settings }],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export function activeNavItem(pathname: string): NavItem | undefined {
  const candidates = ALL_NAV_ITEMS.filter((item) =>
    item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return candidates.sort((a, b) => b.href.length - a.href.length)[0];
}

export function navGroupFor(pathname: string): string {
  const active = activeNavItem(pathname);
  if (!active) return 'Workspace';
  return NAV_GROUPS.find((group) => group.items.some((item) => item.href === active.href))?.label ?? 'Workspace';
}
