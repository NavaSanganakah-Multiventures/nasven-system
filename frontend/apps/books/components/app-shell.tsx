'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { BrandMark } from './brand-mark';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { InvoicesProvider } from '@/lib/invoices-context';
import { ToastProvider } from './toast';

function BootScreen({ message = 'Opening the ledger' }: { message?: string }) {
  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <BrandMark size={48} />
        <div>
          <p className="text-sm font-medium text-slate-200">NASVEN Books</p>
          <p className="mt-1 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brass-400" />
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <div className="print-hide sticky top-0 hidden h-screen lg:block">
        <Sidebar />
      </div>

      {mobileOpen ? (
        <div className="print-hide fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation overlay"
          />
          <div className="animate-fade absolute inset-y-0 left-0 shadow-2xl">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={pathname} className="animate-fade mx-auto w-full max-w-[1480px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status } = useAuth();
  const isLoginRoute = pathname === '/login';

  useEffect(() => {
    if (status === 'unauthenticated' && !isLoginRoute) {
      router.replace('/login');
    }
  }, [status, isLoginRoute, router]);

  if (isLoginRoute) return <>{children}</>;

  if (status === 'loading') return <BootScreen />;

  if (status === 'unauthenticated') {
    return <BootScreen message="Redirecting to secure sign in" />;
  }

  return (
    <InvoicesProvider>
      <Shell>{children}</Shell>
    </InvoicesProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthGate>{children}</AuthGate>
      </ToastProvider>
    </AuthProvider>
  );
}
