import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ (Manage Consultation)',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: '/console',
  },
};

export default function ConsultManageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
