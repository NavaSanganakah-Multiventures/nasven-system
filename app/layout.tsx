import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
  description: 'Backend status gateway for the Nasven Suite (CRM, LMS/ERP, Books, Desk) — IT Services & Product Development by Navasanganakah Multiventures (OPC) Private Limited, a DPIIT-recognized startup.',
  openGraph: {
    title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
    description: 'Backend status gateway for the Nasven Suite (CRM, LMS/ERP, Books, Desk) — IT Services & Product Development by Navasanganakah Multiventures (OPC) Private Limited, a DPIIT-recognized startup.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nasven Backend Monorepo | Navasanganakah Multiventures',
    description: 'Backend status gateway for the Nasven Suite (CRM, LMS/ERP, Books, Desk) — IT Services & Product Development by Navasanganakah Multiventures (OPC) Private Limited, a DPIIT-recognized startup.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
