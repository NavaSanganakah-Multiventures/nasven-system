import type { Metadata } from 'next';
import './globals.css';
import { BASE_URL } from '@/lib/seo';
import { AuthProvider } from '@/components/AuthProvider';
import SessionExpiredRedirect from '@/components/SessionExpiredRedirect';
import ClientPolyfill from './client-polyfill';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'VartaLekh — आधुनिक प्रकाशन मंच',
    template: '%s | VartaLekh',
  },
  description: 'आधुनिक पाठकों के लिए संपादकीय मंच — शिक्षा, तकनीक, समसामयिक विषय और जीवनशैली पर लेख।',
  keywords: ['editorial', 'publishing', 'blog', 'news', 'vartalekh', 'modern reading'],
  other: {
    "google-adsense-account": "ca-pub-8655811378612696"
  }
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="hi">
      <body className="font-sans antialiased bg-gray-50 text-gray-900" suppressHydrationWarning>
        <ClientPolyfill />
        <AuthProvider>
          <SessionExpiredRedirect />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
