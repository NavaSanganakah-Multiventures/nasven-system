"use client";

// Auth-aware navbar actions (client island): signed-in users get
// write/dashboard links, signed-out users get the publisher CTA. Split
// from the server-rendered Navbar so the chrome itself is SSR'd.
import Link from 'next/link';
import { PenLine } from 'lucide-react';
import { useAuth } from './AuthProvider';
import PublisherCta from './PublisherCta';

export function NavbarDesktopAuth() {
  const { isLoggedIn } = useAuth();
  if (!isLoggedIn) return <PublisherCta size="md" showLoginLink={false} />;
  return (
    <span className="flex items-center gap-5">
      <Link
        href="/dashboard/write"
        className="px-5 py-2.5 bg-foreground text-accent-contrast rounded-xl text-sm font-bold hover:bg-purple-600 transition-all shadow-lg shadow-gray-200 hover:shadow-purple-100 flex items-center gap-2"
      >
        <PenLine size={16} /> लेख लिखें
      </Link>
      <Link href="/dashboard/overview" className="text-sm font-bold text-text-soft hover:text-purple-600 transition-all hover:translate-y-[-1px]">Dashboard</Link>
    </span>
  );
}

export function NavbarMobileAuth() {
  const { isLoggedIn } = useAuth();
  if (!isLoggedIn) {
    return (
      <div>
        <PublisherCta size="sm" showLoginLink={false} />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Link
        href="/dashboard/write"
        className="flex items-center justify-center gap-2 px-4 py-3 bg-foreground text-accent-contrast rounded-xl text-center font-bold"
      >
        <PenLine size={18} /> लेख लिखें
      </Link>
      <Link
        href="/dashboard/overview"
        className="block px-4 py-2 text-center text-sm font-bold text-text-soft hover:text-purple-600"
      >
        Dashboard
      </Link>
    </div>
  );
}
