import type { Metadata } from 'next';
import { AuthProvider } from '@/components/AuthProvider';
import { Navbar } from '@/components/Navbar';

import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN Consult — सत्यापित ज्योतिषी से ऑनलाइन परामर्श',
  description:
    'सत्यापित वैदिक ज्योतिषी खोजें, लाइव समय-स्लॉट चुनें और कुंडली, विवाह, करियर या स्वास्थ्य पर व्यक्तिगत परामर्श बुक करें।',
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>
        <AuthProvider>
          <Navbar />
          {children}
          <footer className="mt-16 border-t border-[var(--border)] bg-surface py-8 text-center text-xs text-[var(--text-muted)]">
            <p>© 2026 NAVASANGANAKAH MULTIVENTURES (OPC) PVT LTD — NASVEN Consult</p>
            <p className="mt-1">
              <a href="https://astrology.nasven.com/account-deletion" className="underline">खाता हटाएँ</a>
              {' • '}
              <a href="https://www.navasanganakah.com/en/legal/privacy" className="underline">Privacy</a>
            </p>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
