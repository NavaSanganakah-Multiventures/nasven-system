import type { Metadata, Viewport } from 'next';
import './globals.css';
import './utilities.css';
import './print.css';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = {
  metadataBase: new URL('https://books.nasven.com'),
  title: {
    default: 'NASVEN Books — Finance & GST Ledger',
    template: '%s · NASVEN Books',
  },
  description:
    'Sovereign GST invoicing, receivables and financial ledger for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.',
  applicationName: 'NASVEN Books',
  authors: [{ name: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED' }],
  robots: { index: false, follow: false },
  openGraph: {
    title: 'NASVEN Books — Finance & GST Ledger',
    description: 'Sovereign GST invoicing, receivables and financial ledger.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#060a11',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
