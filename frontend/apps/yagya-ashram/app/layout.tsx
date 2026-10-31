import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'यज्ञ आश्रम - आधिकारिक वेबसाइट',
  description: 'यज्ञ आश्रम की आधिकारिक वेबसाइट। धर्म, अध्यात्म और वैदिक शिक्षा का केंद्र। नवसङ्गणकः मल्टीवेंचर्स द्वारा संचालित।',
  openGraph: {
    title: 'यज्ञ आश्रम - आधिकारिक वेबसाइट',
    description: 'यज्ञ आश्रम की आधिकारिक वेबसाइट। धर्म, अध्यात्म और वैदिक शिक्षा का केंद्र।',
    locale: 'hi_IN',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi">
      <body className="antialiased font-sans text-gray-900 bg-gray-50">
        {children}
      </body>
    </html>
  );
}
