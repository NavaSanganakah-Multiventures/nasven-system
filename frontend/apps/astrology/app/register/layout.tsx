import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'नया खाता — NASVEN Account',
  description: 'NASVEN का केंद्रीय OpenID Connect 1.0 पहचान केंद्र। नया खाता बनाएँ।',
  path: '/register',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
