import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN Account — एक पहचान, हर प्लेटफ़ॉर्म',
  description:
    'NASVEN का केंद्रीय पहचान केंद्र। एक बार लॉगिन कीजिए, और हर NASVEN प्लेटफ़ॉर्म पर अपने आप लॉगिन रहिए।',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="hi" className="dark">
      <body className="min-h-screen bg-ink-900 text-mist-100 antialiased">
        {children}
      </body>
    </html>
  );
}
