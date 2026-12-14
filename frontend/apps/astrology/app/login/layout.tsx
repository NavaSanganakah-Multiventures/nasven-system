import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'लॉगिन — NASVEN Account',
  description: 'NASVEN का केंद्रीय OpenID Connect 1.0 पहचान केंद्र। एक बार सुरक्षित लॉगिन करें।',
  path: '/login',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
