import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NASVEN Sovereign Superadmin Command Console',
  description: 'Master Superadmin Control Panel for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#060913] text-gray-100 antialiased font-sans" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

