"use client";

import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { FileText, LayoutDashboard, LogOut, Users, Tag, AlertCircle, BarChart3, Settings, Menu, X, User, BadgeCheck, Navigation, Bookmark } from 'lucide-react';
import { useAuth } from './AuthProvider';

interface DashboardSidebarProps {
  user: any;
}

export default function DashboardSidebar({ user }: DashboardSidebarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Central roles: Admin = central superadmin; Artist = vartalekh profile
  // role/artist_status; every other logged-in user is an author.
  const isAdmin = Boolean(user?.isSuperAdmin || user?.is_superadmin);
  const isArtist = user?.role === 'Artist' || user?.artist_status === 'approved';
  const displayRole = isAdmin ? 'Admin' : isArtist ? 'Artist' : user?.role || 'Editor';

  const menuItems = [
    { name: 'Overview', href: '/dashboard/overview', icon: BarChart3, adminOnly: true },
    { name: 'Write Article', href: '/dashboard/write', icon: FileText, adminOnly: false },
    { name: 'Manage Posts', href: '/dashboard/posts', icon: LayoutDashboard, adminOnly: false },
    { name: 'Saved / सहेजे लेख', href: '/dashboard/bookmarks', icon: Bookmark, adminOnly: false },
    { name: 'Categories', href: '/dashboard/categories', icon: Tag, adminOnly: true },
    { name: 'Navigation', href: '/dashboard/navigation', icon: Navigation, adminOnly: true },
    { name: 'Settings', href: '/dashboard/settings', icon: Settings, adminOnly: true },
    { name: 'User Access', href: '/dashboard/users', icon: Users, adminOnly: true },
    { name: 'My Profile', href: '/dashboard/profile', icon: User, adminOnly: false },
    { name: 'Artist Dashboard', href: '/dashboard/artist-dashboard', icon: BadgeCheck, adminOnly: false },
    // Hidden once approved: re-applying resets artist_status to pending.
    { name: 'Become Artist', href: '/dashboard/artist', icon: BadgeCheck, adminOnly: false, hideIfArtistApproved: true },
    { name: 'Artist Requests', href: '/dashboard/artist-applications', icon: BadgeCheck, adminOnly: true },
    { name: 'System Logs', href: '/dashboard/logs', icon: AlertCircle, adminOnly: true },
  ];

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between bg-surface border-b border-line p-4 sticky top-0 z-40 shadow-sm">
        <Link href="/">
          <h1 className="text-xl font-bold tracking-tight font-space text-foreground">
            Varta<span className="text-purple-600">Lekh</span>
          </h1>
        </Link>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 text-text-soft hover:bg-surface-2 rounded-lg transition-colors"
        >
          <Menu size={24} />
        </button>
      </div>

      {/* Overlay for mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-foreground/50 z-40 md:hidden transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 bg-surface border-r border-surface-2 flex flex-col z-50 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-transform duration-300 w-72
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:sticky md:top-0 md:h-screen'}
      `}>
        <div className="p-8 border-b border-background flex items-center justify-between bg-gradient-to-b from-purple-50/50 to-transparent">
          <div>
            <Link href="/" onClick={() => setMobileMenuOpen(false)} className="group inline-block">
              <h1 className="text-3xl font-extrabold tracking-tight font-space text-foreground group-hover:opacity-80 transition-opacity">
                Varta<span className="text-purple-600">Lekh</span>
              </h1>
            </Link>
            <p className="text-xs font-bold text-muted mt-2 uppercase tracking-widest">Dashboard</p>
          </div>
          <button
            className="md:hidden p-2 text-muted hover:bg-surface-2 rounded-lg transition-colors"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-6 space-y-2 overflow-y-auto custom-scrollbar">
          {menuItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null;
          if ((item as any).hideIfArtistApproved && (user?.artist_status === 'approved' || user?.role === 'Artist')) return null;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`relative flex items-center gap-4 px-4 py-3.5 text-sm font-bold rounded-2xl transition-all duration-300 group ${
                isActive
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-accent-contrast shadow-[0_8px_16px_rgba(124,58,237,0.2)] before:absolute before:left-0 before:top-1/2 before:h-6 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-surface/90'
                  : 'text-muted hover:text-foreground hover:bg-background'
              }`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <item.icon size={20} className={`transition-transform duration-300 ${isActive ? 'text-accent-contrast scale-110' : 'text-muted group-hover:scale-110 group-hover:text-purple-600'}`} />
              {item.name}
            </Link>
          );
        })}
        </nav>

        <div className="p-8 border-t border-background bg-gradient-to-t from-background/80 to-transparent">
          {user && (
            <div className="mb-6 p-4 rounded-2xl bg-surface border border-surface-2 shadow-sm flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center font-bold text-purple-600 border border-purple-200">
                {user.name?.charAt(0)}
              </div>
              <div className="overflow-hidden">
                <p className="text-sm font-extrabold text-foreground truncate">{user.name}</p>
                <p className="text-[10px] uppercase tracking-widest text-purple-600 font-bold mt-0.5">{displayRole}</p>
              </div>
            </div>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-sm font-bold text-red-600 rounded-xl hover:bg-red-600 hover:text-accent-contrast hover:shadow-[0_8px_16px_rgba(220,38,38,0.2)] transition-all duration-300 group"
          >
            <LogOut size={18} className="group-hover:-translate-x-1 transition-transform" /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
