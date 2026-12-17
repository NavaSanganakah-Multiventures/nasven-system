import Link from 'next/link';
import { getNavigation, getSettings } from '@/lib/site-data';
import NavbarMenu from './NavbarMenu';
import { NavbarDesktopAuth } from './NavbarAuth';

export default async function Navbar() {
  const [settings, navItems] = await Promise.all([getSettings(), getNavigation()]);
  const headerItems = navItems.filter((i: any) => i.location === 'header');

  return (
    <header className="border-b border-surface-2 sticky top-0 bg-surface/70 backdrop-blur-xl z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <Link href="/" className="group flex items-center gap-2">
            <div className="w-10 h-10 bg-foreground rounded-xl flex items-center justify-center group-hover:bg-purple-600 transition-colors">
              <span className="text-accent-contrast font-bold text-xl font-space">V</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight font-space">
              {settings?.site_title?.split('Varta')[0] || 'Varta'}<span className="text-purple-600">Lekh</span>
            </h1>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex gap-8 items-center">
            <Link href="/blog" className="text-sm font-bold text-text-soft hover:text-purple-600 transition-all hover:translate-y-[-1px]">Blog</Link>
            {headerItems.map((item: any) => (
              <Link
                key={item.id}
                href={item.url}
                className="text-sm font-bold text-text-soft hover:text-purple-600 transition-all hover:translate-y-[-1px]"
              >
                {item.label}
              </Link>
            ))}
            <NavbarDesktopAuth />
          </nav>

          <NavbarMenu navItems={headerItems} />
        </div>
      </div>
    </header>
  );
}
