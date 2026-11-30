import type {Metadata} from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'Astrology NASA — वैदिक ज्योतिष गणना मंच',
  description: 'NASVEN Astrology NASA — Kundali, Dasha, Panchang, Muhurat, Matchmaking aur Vedic weather — apne hi server par, apne hi ganit se.',
  openGraph: {
    title: 'Astrology NASA — वैदिक ज्योतिष गणना मंच',
    description: 'Kundali, Dasha, Panchang, Muhurat, Matchmaking aur Vedic weather — apne hi server par.',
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