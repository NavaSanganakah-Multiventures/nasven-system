import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
  description: 'Production-grade, zero-lock-in unified backend for Nasven Suite (CRM, LMS/ERP, Books, Desk) by Navasanganakah Multiventures',
  openGraph: {
    title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
    description: 'Production-grade, zero-lock-in unified backend for Nasven Suite (CRM, LMS/ERP, Books, Desk) by Navasanganakah Multiventures',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
    description: 'Production-grade, zero-lock-in unified backend for Nasven Suite (CRM, LMS/ERP, Books, Desk) by Navasanganakah Multiventures',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
