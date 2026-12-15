import type { Metadata } from 'next';

/** The OIDC callback is a functional endpoint, never a search result. */
export const metadata: Metadata = {
  title: 'Signing in — Nasven',
  robots: { index: false, follow: false },
};

export default function AuthCallbackLayout({ children }: { children: React.ReactNode }) {
  return children;
}
