import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: 'OpenID लॉगिन कॉलबैक',
    description: 'NASVEN SSO callback.',
    path: '/auth/callback',
    keywords: [],
  }),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
