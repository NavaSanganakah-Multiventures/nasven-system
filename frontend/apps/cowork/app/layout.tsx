import type { Metadata } from 'next';
import { AuthProvider } from '@/components/AuthProvider';
import SessionExpiredRedirect from '@/components/SessionExpiredRedirect';
import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN Cowork — AI कार्यशाला',
  description:
    'NASVEN Cowork: chat, कौशल, नियत कार्य, ज्ञान आधार और बाह्य संयोजन — एक ही login से।',
  applicationName: 'NASVEN Cowork',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }] },
  // Auth-gated workspace: never indexed (Rule 23 spirit for app surfaces).
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>
        <a className="skip-link" href="#main-content">
          मुख्य सामग्री पर जाएँ
        </a>
        <AuthProvider>
          <SessionExpiredRedirect />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
