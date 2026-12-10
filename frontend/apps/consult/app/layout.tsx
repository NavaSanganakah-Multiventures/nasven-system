import type { Metadata } from 'next';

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
        <nav className="border-b border-[var(--border)] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <a href="/" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-700 text-lg text-white">🕉️</span>
              <span className="leading-tight">
                <span className="block text-base font-bold text-[var(--text)]">
                  NASVEN <span className="text-[var(--accent)]">Consult</span>
                </span>
                <span className="hidden text-[10px] text-[var(--text-muted)] sm:block">सत्यापित ज्योतिषी परामर्श</span>
              </span>
            </a>
            <div className="flex items-center gap-3 text-xs">
              <a href="/appointments" className="text-[var(--text-muted)] hover:text-[var(--accent)]">मेरे अपॉइंटमेंट</a>
              <a href="/portal" className="hidden text-[var(--text-muted)] hover:text-[var(--accent)] sm:inline">ज्योतिषी पोर्टल</a>
              <a href="https://astrology.nasven.com" className="text-[var(--text-muted)] hover:text-[var(--accent)]">कुंडली व गणना</a>
            </div>
          </div>
        </nav>
        {children}
        <footer className="mt-16 border-t border-[var(--border)] bg-white py-8 text-center text-xs text-[var(--text-muted)]">
          <p>© 2026 NAVASANGANAKAH MULTIVENTURES (OPC) PVT LTD — NASVEN Consult</p>
          <p className="mt-1">
            <a href="https://astrology.nasven.com/account-deletion" className="underline">खाता हटाएँ</a>
            {' • '}
            <a href="https://www.navasanganakah.com/en/legal/privacy" className="underline">Privacy</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
