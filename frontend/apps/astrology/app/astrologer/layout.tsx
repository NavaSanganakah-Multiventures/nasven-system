import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ज्योतिषी पोर्टल | NASVEN Jyotish',
  robots: { index: false, follow: false },
};

export default function AstrologerPortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
