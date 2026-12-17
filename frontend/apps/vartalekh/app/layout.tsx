import type { Metadata } from 'next';
import { Noto_Sans_Devanagari, Space_Grotesk } from 'next/font/google';
import './globals.css';

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-devanagari',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});
import { BASE_URL } from '@/lib/seo';
import { AuthProvider } from '@/components/AuthProvider';
import SessionExpiredRedirect from '@/components/SessionExpiredRedirect';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'VartaLekh — आधुनिक प्रकाशन मंच',
    template: '%s | VartaLekh',
  },
  description: 'आधुनिक पाठकों के लिए संपादकीय मंच — शिक्षा, तकनीक, समसामयिक विषय और जीवनशैली पर लेख।',
  keywords: ['editorial', 'publishing', 'blog', 'news', 'vartalekh', 'modern reading'],
  alternates: {
    types: {
      'application/rss+xml': '/feed.xml',
    },
  },
  other: {
    "google-adsense-account": "ca-pub-8655811378612696"
  }
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="hi">
      <body className={`font-sans antialiased bg-background text-foreground ${notoSansDevanagari.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
        <AuthProvider>
          <SessionExpiredRedirect />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
