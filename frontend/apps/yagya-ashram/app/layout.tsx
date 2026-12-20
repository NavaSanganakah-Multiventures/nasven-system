import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.yagyaashram.com'),
  title: {
    default: 'यज्ञ आश्रम • वैदिक सनातन धर्म एवं नित्य अग्निहोत्र तीर्थ',
    template: '%s • यज्ञ आश्रम',
  },
  description:
    'यज्ञ आश्रम की आधिकारिक वेबसाइट। वैदिक सनातन परंपरा, नित्य दैनिक अग्निहोत्र, गोसंरक्षण एवं वेद-वेदांग शिक्षा का संप्रभु आध्यात्मिक केंद्र। नवसङ्गणकः मल्टीवेंचर्स द्वारा संचालित।',
  keywords: [
    'यज्ञ आश्रम',
    'अग्निहोत्र',
    'वैदिक यज्ञ',
    'महामृत्युंजय यज्ञ',
    'नवग्रह शांति',
    'गोशाला',
    'गुरुकुल',
    'सुठालिया',
    'राजगढ़',
    'yagya ashram',
  ],
  authors: [{ name: 'नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड' }],
  openGraph: {
    title: 'यज्ञ आश्रम • वैदिक सनातन धर्म एवं नित्य अग्निहोत्र तीर्थ',
    description: 'यज्ञ आश्रम की आधिकारिक वेबसाइट। धर्म, अध्यात्म और वैदिक शिक्षा का केंद्र।',
    url: 'https://www.yagyaashram.com',
    siteName: 'यज्ञ आश्रम',
    locale: 'hi_IN',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: '#070a14',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi" className="dark scroll-smooth">
      <body className="antialiased font-sans text-foreground bg-background">
        {children}
      </body>
    </html>
  );
}
