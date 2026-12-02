import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'अपॉइंटमेंट प्रबंधन (Manage Consultation)',
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: '/consult/manage',
  },
};

export default function ConsultManageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
