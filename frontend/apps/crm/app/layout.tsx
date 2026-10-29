import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN CRM - Enterprise Sales Engine',
  description:
    'Production-grade CRM & Sales Pipeline Engine for Navasanganakah Multiventures with 3D interactive funnel, lead analytics, and AI scoring.',
  openGraph: {
    title: 'NASVEN CRM - Enterprise Sales Engine',
    description:
      'Production-grade CRM & Sales Pipeline Engine for Navasanganakah Multiventures with 3D interactive funnel, lead analytics, and AI scoring.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NASVEN CRM - Enterprise Sales Engine',
    description:
      'Production-grade CRM & Sales Pipeline Engine for Navasanganakah Multiventures with 3D interactive funnel, lead analytics, and AI scoring.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased font-sans bg-neutral-950 text-neutral-100" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
