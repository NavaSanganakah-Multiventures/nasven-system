'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NAV_GROUPS, PRIMARY_LINKS, toolsByCategory } from './nav-config';

export default function DesktopNav() {
  const pathname = usePathname();
  const [toolsOpenPath, setToolsOpenPath] = useState<string | null>(null);
  const toolsOpen = toolsOpenPath === pathname;

  useEffect(() => {
    if (!toolsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setToolsOpenPath(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toolsOpen]);

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  return (
    <nav aria-label="मुख्य नेविगेशन" className="hidden items-center gap-1 lg:flex">
      {PRIMARY_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={cn(
            'rounded-lg px-3 py-2 text-xs font-medium transition',
            isActive(link.href)
              ? 'bg-accent/15 text-accent'
              : 'text-slate-300 hover:bg-surface-2 hover:text-foreground'
          )}
        >
          {link.label}
        </Link>
      ))}

      <div className="relative">
        <button
          type="button"
          onClick={() => setToolsOpenPath((openPath) => (openPath === pathname ? null : pathname))}
          aria-expanded={toolsOpen}
          aria-controls="tools-mega-menu"
          className={cn(
            'inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium transition',
            toolsOpen
              ? 'bg-accent/15 text-accent'
              : 'text-slate-300 hover:bg-surface-2 hover:text-foreground'
          )}
        >
          सभी उपकरण
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition', toolsOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </button>

        {toolsOpen ? (
          <div
            id="tools-mega-menu"
            className="absolute right-0 top-full z-50 mt-2 w-[46rem] rounded-2xl border border-line bg-surface p-4 shadow-2xl"
          >
            <div className="grid grid-cols-2 gap-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.id}>
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-accent">
                    {group.title}
                  </p>
                  <p className="px-2 pb-1 text-[10px] text-muted">{group.blurb}</p>
                  <ul className="space-y-0.5">
                    {toolsByCategory(group.id).map((tool) => (
                      <li key={tool.href}>
                        <Link
                          href={tool.href}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-300 transition hover:bg-surface-2 hover:text-foreground"
                        >
                          <tool.icon className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                          <span className="truncate">{tool.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <Link
              href="/tools"
              className="mt-3 flex items-center justify-center rounded-xl border border-accent/30 bg-accent/10 py-2 text-xs font-semibold text-accent transition hover:bg-accent/15"
            >
              सम्पूर्ण उपकरण संग्रह देखें →
            </Link>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
