"use client";
import { vartalekhFetch } from '@/lib/api-client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Menu, X, PenLine } from 'lucide-react';
import { useAuth } from './AuthProvider';
import PublisherCta from './PublisherCta';

export default function Navbar() {
  const { isLoggedIn } = useAuth();
  const [settings, setSettings] = useState<any>(null);
  const [navItems, setNavItems] = useState<any[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    vartalekhFetch('/settings').then(res => res.json()).then(setSettings).catch(() => {});
    vartalekhFetch('/navigation').then(res => res.json()).then(data => {
      setNavItems(Array.isArray(data) ? data.filter((i: any) => i.location === 'header') : []);
    }).catch(() => {});
  }, []);

  return (
    <header className="border-b border-gray-100 sticky top-0 bg-white/70 backdrop-blur-xl z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          <Link href="/" className="group flex items-center gap-2">
            <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center group-hover:bg-purple-600 transition-colors">
              <span className="text-white font-bold text-xl font-space">V</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight font-space">
              {settings?.site_title?.split('Varta')[0] || 'Varta'}<span className="text-purple-600">Lekh</span>
            </h1>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex gap-8 items-center">
            <Link href="/blog" className="text-sm font-bold text-gray-600 hover:text-purple-600 transition-all hover:translate-y-[-1px]">Blog</Link>
            {navItems.map(item => (
              <Link 
                key={item.id} 
                href={item.url} 
                className="text-sm font-bold text-gray-600 hover:text-purple-600 transition-all hover:translate-y-[-1px]"
              >
                {item.label}
              </Link>
            ))}
            {isLoggedIn ? (
              <div className="flex items-center gap-5">
                <Link
                  href="/dashboard/write"
                  className="px-5 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-purple-600 transition-all shadow-lg shadow-gray-200 hover:shadow-purple-100 flex items-center gap-2"
                >
                  <PenLine size={16} /> लेख लिखें
                </Link>
                <Link href="/dashboard/overview" className="text-sm font-bold text-gray-600 hover:text-purple-600 transition-all hover:translate-y-[-1px]">Dashboard</Link>
              </div>
            ) : (
              <PublisherCta size="md" showLoginLink={false} />
            )}
          </nav>

          {/* Mobile Toggle */}
          <button className="md:hidden p-2 text-gray-600" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-100 p-4 space-y-4 animate-in slide-in-from-top duration-300">
          <Link href="/blog" className="text-sm font-bold text-gray-600 hover:text-purple-600 transition-all hover:translate-y-[-1px]">Blog</Link>
            {navItems.map(item => (
            <Link 
              key={item.id} 
              href={item.url} 
              className="block px-4 py-2 text-lg font-bold text-gray-800 hover:bg-purple-50 rounded-lg"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          {isLoggedIn ? (
            <div className="space-y-2">
              <Link
                href="/dashboard/write"
                className="flex items-center justify-center gap-2 px-4 py-3 bg-gray-900 text-white rounded-xl text-center font-bold"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <PenLine size={18} /> लेख लिखें
              </Link>
              <Link
                href="/dashboard/overview"
                className="block px-4 py-2 text-center text-sm font-bold text-gray-700 hover:text-purple-600"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Dashboard
              </Link>
            </div>
          ) : (
            <div>
              <PublisherCta size="sm" showLoginLink={false} />
            </div>
          )}
        </div>
      )}
    </header>
  );
}
