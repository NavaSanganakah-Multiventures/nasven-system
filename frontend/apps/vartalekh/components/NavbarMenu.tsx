"use client";

// Mobile menu toggle island: only the open/close state is client-side;
// the links themselves arrive as server-rendered props.
import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { NavbarMobileAuth } from './NavbarAuth';

export default function NavbarMenu({ navItems }: { navItems: Array<{ id: string; url: string; label: string }> }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      <button className="md:hidden p-2 text-gray-600" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Menu">
        {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {isMobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-100 p-4 space-y-4 animate-in slide-in-from-top duration-300">
          <Link href="/blog" className="text-sm font-bold text-gray-600 hover:text-purple-600 transition-all hover:translate-y-[-1px]">Blog</Link>
          {navItems.map((item) => (
            <Link
              key={item.id}
              href={item.url}
              className="block px-4 py-2 text-lg font-bold text-gray-800 hover:bg-purple-50 rounded-lg"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <NavbarMobileAuth />
        </div>
      )}
    </>
  );
}
