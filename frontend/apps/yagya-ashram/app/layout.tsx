import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'यज्ञ आश्रम • वैदिक सनातन धर्म एवं नित्य अग्निहोत्र तीर्थ',
  description: 'यज्ञ आश्रम की आधिकारिक वेबसाइट। वैदिक सनातन परंपरा, नित्य दैनिक अग्निहोत्र, गोसंरक्षण एवं वेद-वेदांग शिक्षा का संप्रभु आध्यात्मिक केंद्र। नवसङ्गणकः मल्टीवेंचर्स द्वारा संचालित।',
  openGraph: {
    title: 'यज्ञ आश्रम • वैदिक सनातन धर्म एवं नित्य अग्निहोत्र तीर्थ',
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
    <html lang="hi" className="scroll-smooth">
      <body className="antialiased font-sans text-slate-100 bg-[#080c16]">
        {children}
      </body>
    </html>
  );
}
