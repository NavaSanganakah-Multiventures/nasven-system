import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Client Portal — NASVEN',
  description: 'आपकी website project की स्थिति, GitHub connection और deliverables — एक ही जगह।',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className="dark">
      <body className="min-h-screen bg-ink-950 bg-celestial-grid text-mist-100 antialiased selection:bg-saffron-400/25 selection:text-saffron-200">
        {children}
      </body>
    </html>
  );
}
