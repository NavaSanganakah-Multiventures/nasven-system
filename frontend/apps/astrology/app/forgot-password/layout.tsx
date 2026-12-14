import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'पासवर्ड भूल गए — NASVEN Account',
  description: 'NASVEN account ka password reset karein.',
  path: '/forgot-password',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
