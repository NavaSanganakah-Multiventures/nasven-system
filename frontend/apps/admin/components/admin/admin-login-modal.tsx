'use client';

import { useState, useEffect } from 'react';
import { Shield, ArrowRight, Loader2 } from 'lucide-react';
import { ADMIN_AUTH_NOTICE_KEY } from '@/lib/use-admin-session';
import { startAdminOidcLogin } from '@/lib/oidc';

interface AdminLoginModalProps {
  onSuccess?: (token: string, user: any, refreshToken?: string) => void;
}

export function AdminLoginModal({}: AdminLoginModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const stored = sessionStorage.getItem(ADMIN_AUTH_NOTICE_KEY);
        if (stored) {
          sessionStorage.removeItem(ADMIN_AUTH_NOTICE_KEY);
          setNotice(stored);
        }
      } catch {
        // Ignore storage restrictions; the modal is still usable.
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOidcLogin = async () => {
    setIsLoading(true);
    await startAdminOidcLogin();
  };

  return (
    <main className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-amber-500/30 p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600" />

        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
            <Shield className="w-6 h-6 text-amber-400" />
          </div>
          <h2 className="text-xl font-bold font-serif text-foreground tracking-tight">
            NASVEN मास्टर सुपरएडमिन कंसोल
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            नवसंगणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड के केंद्रीय प्रबंधन पोर्टल में NASVEN OpenID Connect (PKCE + 2FA) द्वारा प्रवेश करें।
          </p>
        </div>

        {notice && (
          <div className="mb-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
            {notice}
          </div>
        )}

        <button
          type="button"
          onClick={handleOidcLogin}
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-background font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              NASVEN OpenID से सुपरएडमिन प्रवेश करें <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </main>
  );
}
