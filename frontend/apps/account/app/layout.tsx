import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN Account — एक पहचान, हर प्लेटफ़ॉर्म',
  description:
    'NASVEN का केंद्रीय OpenID Connect 1.0 पहचान केंद्र। एक बार सुरक्षित लॉगिन करें और ज्योतिष, यज्ञ आश्रम, एवं सभी NASVEN सेवाओं पर सहज प्रवेश पाएँ।',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="hi" className="dark">
      <body className="min-h-screen bg-ink-950 bg-celestial-grid text-mist-100 antialiased selection:bg-saffron-400/25 selection:text-saffron-200">
        {children}
      </body>
    </html>
  );
}
