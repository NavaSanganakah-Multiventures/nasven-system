import type { ReactNode } from 'react';
import { RootProvider } from 'fumadocs-ui/provider/next';
import './globals.css';

export const metadata = {
  title: {
    default: 'NASVEN Docs',
    template: '%s | NASVEN Docs',
  },
  description:
    'NAVASANGANAKAH MULTIVENTURES (OPC) — NASVEN sovereign platform documentation portal.',
  robots: { index: true, follow: true },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  );
}
