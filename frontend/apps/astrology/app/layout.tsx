import type {Metadata} from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
  description: 'NASVEN Jyotish — Kundali, Dasha, Panchang, Muhurat, Matchmaking aur Kāla-Vidhāna-Śāstra computational astronomy portal.',
  openGraph: {
    title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    description: 'Kundali, Dasha, Panchang, Muhurat, Matchmaking aur Kāla-Vidhāna-Śāstra computational astronomy.',
    type: 'website',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="hi">
      <body suppressHydrationWarning className="flex min-h-screen flex-col">
        <AuthProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}