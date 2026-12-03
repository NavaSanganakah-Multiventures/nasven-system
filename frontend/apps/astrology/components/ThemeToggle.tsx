'use client';

import { Moon, Sun } from 'lucide-react';

/**
 * Light/dark toggle. The icon is chosen with CSS (`dark:` variant) instead of
 * React state so the server and client markup match and there is no hydration
 * flicker; the pre-paint script in `layout.tsx` already set the class.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = !root.classList.contains('dark');
    root.classList.toggle('dark', next);
    root.style.colorScheme = next ? 'dark' : 'light';
    try {
      localStorage.setItem('nasven-theme', next ? 'dark' : 'light');
    } catch {
      /* private mode: keep the in-memory class only */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="लाइट या डार्क थीम बदलें"
      title="थीम बदलें"
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface/70 text-muted transition hover:border-accent/50 hover:text-accent ${className}`}
    >
      <Moon className="h-4 w-4 dark:hidden" aria-hidden="true" />
      <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
    </button>
  );
}
