import type { Metadata } from 'next';

// Single-use payment link: deliberately no canonical (the token URL must
// never be indexed or shared as canonical), home page is the reference.
export const metadata: Metadata = {
  title: 'भुगतान',
  description: 'परामर्श शुल्क का सुरक्षित ऑनलाइन भुगतान।',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
