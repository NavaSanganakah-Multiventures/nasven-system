import type {Metadata} from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.nasven.com'),
  title: 'Nasven — Sovereign Vedic & Computational Systems',
  description:
    'Official portal for Nasven, building sovereign Vedic astrology, Yagya Ashram portals, and self-hosted computational infrastructure. A registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    title: 'Nasven — Sovereign Vedic & Computational Systems',
    description:
      'Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
    url: 'https://www.nasven.com',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nasven — Sovereign Vedic & Computational Systems',
    description:
      'Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body className="bg-[#070b14] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}