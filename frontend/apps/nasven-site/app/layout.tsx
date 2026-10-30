import type {Metadata} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Nasven — A Visionary Enterprise in Modern Computing',
  description: 'Official central hub landing page for Nasven, engineering next-generation educational platforms, real-time social networks, and serverless infrastructure. A registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    title: 'Nasven — A Visionary Enterprise in Modern Computing',
    description: 'Engineering the future of cloud & edge computing. Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nasven — A Visionary Enterprise in Modern Computing',
    description: 'Engineering the future of cloud & edge computing. Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body className="bg-[#070b14] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}