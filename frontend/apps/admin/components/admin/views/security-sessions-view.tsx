'use client';

import { useState, useEffect } from 'react';
import { ShieldCheck, Laptop, Smartphone, Trash2, RefreshCw, AlertTriangle, KeyRound, Lock, CheckCircle2, Shield, Key, Globe, XCircle, Loader2 } from 'lucide-react';
import { adminApi, AdminSession } from '@/lib/admin-api';
import { useAdminSession } from '@/lib/use-admin-session';
import { SecurityAuditTable } from './security-audit-table';
import { SecurityCredentialsForm } from './security-credentials-form';
import { SecurityIpPerimeter } from './security-ip-perimeter';

interface SecuritySessionsViewProps {
  token: string | null;
  adminEmail: string;
}

export function SecuritySessionsView({ token, adminEmail }: SecuritySessionsViewProps) {
  const { adminUser } = useAdminSession();
  const [activeTab, setActiveTab] = useState<'sessions' | 'ip-perimeter' | 'audit' | 'credentials'>('sessions');
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  // Live 2FA state: seeded from the login response, then flipped locally so the
  // card reflects an enable/disable immediately without another login.
  // Master admins are ALWAYS OTP-challenged by the backend login guard, so the
  // card is permanently "active (mandatory)" for them - no toggle at all.
  const isSuperAdmin = Boolean((adminUser as Record<string, unknown> | null)?.isSuperAdmin);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean | null>(
    adminUser
      ? Boolean((adminUser as Record<string, unknown>).isTwoFactorEnabled) || isSuperAdmin
      : null
  );
  const effectiveTwoFactorEnabled = isSuperAdmin ? true : twoFactorEnabled;
  const [is2faBusy, setIs2faBusy] = useState(false);
  const [showDisableBox, setShowDisableBox] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [showEnableReauth, setShowEnableReauth] = useState(false);
  const [enablePassword, setEnablePassword] = useState('');

  const handleEnableTwoFactor = async (reauthPassword?: string) => {
    if (!token) return;
    setIs2faBusy(true);
    setActionMessage(null);
    try {
      let res = await adminApi.enableTwoFactor(token);
      // Step-up gate: prompt for the password once, re-authenticate, retry.
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED' && !reauthPassword) {
        setShowEnableReauth(true);
        setActionMessage({ text: 'सुरक्षा हेतु पुनः प्रमाणीकरण आवश्यक है — पासवर्ड दर्ज करें।', isError: true });
        return;
      }
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED' && reauthPassword) {
        const reauth = await adminApi.reauthenticate(token, reauthPassword);
        if (!reauth.success) {
          setActionMessage({ text: reauth.error?.message || 'पुनः प्रमाणीकरण विफल रहा।', isError: true });
          return;
        }
        res = await adminApi.enableTwoFactor(token);
      }
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED') {
        // Retried once already — stop instead of looping the prompt.
        setShowEnableReauth(false);
        setEnablePassword('');
        setActionMessage({ text: 'पुनः प्रमाणीकरण के बाद भी 2FA सक्रिय नहीं हो सका। कृपया पुनः प्रयास करें।', isError: true });
        return;
      }
      if (res.success) {
        setTwoFactorEnabled(true);
        setShowEnableReauth(false);
        setEnablePassword('');
        setActionMessage({
          text: 'दो-सौतिय सुरक्षा (Email OTP) सक्रिय हो गई। अगली बार लॉगिन पर ईमेल OTP अनिवार्य होगा।',
          isError: false,
        });
      } else {
        setActionMessage({ text: res.error?.message || '2FA सक्रिय नहीं हो सकी।', isError: true });
      }
    } catch {
      setActionMessage({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setIs2faBusy(false);
    }
  };

  const handleDisableTwoFactor = async () => {
    if (!token || !disablePassword) return;
    setIs2faBusy(true);
    setActionMessage(null);
    try {
      let res = await adminApi.disableTwoFactor(token, disablePassword);
      // Step-up gate: the password above is the proof — re-authenticate
      // with it and retry once.
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED') {
        const reauth = await adminApi.reauthenticate(token, disablePassword);
        if (!reauth.success) {
          setActionMessage({ text: reauth.error?.message || 'पुनः प्रमाणीकरण विफल रहा।', isError: true });
          return;
        }
        res = await adminApi.disableTwoFactor(token, disablePassword);
      }
      if (!res.success && res.error?.code === 'REAUTH_REQUIRED') {
        setActionMessage({ text: 'पुनः प्रमाणीकरण के बाद भी 2FA निष्क्रिय नहीं हो सका। कृपया पुनः प्रयास करें।', isError: true });
        return;
      }
      if (res.success) {
        setTwoFactorEnabled(false);
        setShowDisableBox(false);
        setDisablePassword('');
        setActionMessage({ text: '2FA निष्क्रिय कर दी गई।', isError: false });
      } else {
        setActionMessage({ text: res.error?.message || '2FA निष्क्रिय नहीं हो सकी।', isError: true });
      }
    } catch {
      setActionMessage({ text: 'सर्वर त्रुटि।', isError: true });
    } finally {
      setIs2faBusy(false);
    }
  };

  const fetchSessions = async (isCancelled?: () => boolean) => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await adminApi.getActiveSessions(token);
      if (isCancelled?.()) return;
      if (res.success && res.data?.sessions) {
        setSessions(res.data.sessions);
      }
    } catch {
      if (isCancelled?.()) return;
      setActionMessage({ text: 'सत्र डेटा प्राप्त करने में त्रुटि आई।', isError: true });
    } finally {
      if (!isCancelled?.()) setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchSessions(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleRevokeSession = async (sessionId: string) => {
    if (!token) return;
    try {
      const res = await adminApi.revokeSession(token, sessionId);
      if (res.success) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        setActionMessage({ text: 'सत्र सफलतापूर्वक समाप्त कर दिया गया।', isError: false });
      } else {
        setActionMessage({ text: res.error?.message || 'सत्र समाप्त करने में विफलता।', isError: true });
      }
    } catch {
      setActionMessage({ text: 'सर्वर त्रुटि।', isError: true });
    }
  };

  const handleRevokeOthers = async () => {
    if (!token || !window.confirm('क्या आप निश्चित हैं कि आप अन्य सभी उपकरणों से लॉगआउट करना चाहते हैं?')) return;
    setIsRevokingAll(true);
    try {
      const res = await adminApi.revokeOtherSessions(token);
      if (res.success) {
        setActionMessage({ text: 'अन्य सभी सत्र सफलतापूर्वक समाप्त कर दिए गए।', isError: false });
        await fetchSessions();
      } else {
        setActionMessage({ text: res.error?.message || 'कार्रवाई विफल।', isError: true });
      }
    } catch {
      setActionMessage({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setIsRevokingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-foreground font-serif">सत्र एवं 2FA सुरक्षा नियंत्रण (Security & Sessions)</h2>
          <p className="text-xs text-muted">
            सुपरएडमिन खाते के सक्रिय सत्र, सुरक्षा ऑडिट ट्रेल, ब्रूट-फोर्स प्रिवेंशन एवं क्रेडेंशियल प्रबंधन।
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'sessions' && (
            <>
              <button
                onClick={() => void fetchSessions()}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-xl bg-surface border border-line text-text-soft hover:text-foreground text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> रीफ्रेश
              </button>
              {sessions.length > 1 && (
                <button
                  onClick={handleRevokeOthers}
                  disabled={isRevokingAll}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> अन्य सभी सत्र हटाएं
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className={`p-3 rounded-xl text-xs border ${actionMessage.isError ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'}`}>
          {actionMessage.text}
        </div>
      )}

      {/* Security Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-amber-500/30 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <KeyRound className="w-4 h-4" />
            <span>2FA प्रमाणीकरण स्थिति</span>
          </div>
          <div className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            {effectiveTwoFactorEnabled === null ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400" /> स्थिति अज्ञात — पुनः लॉगिन करें
              </>
            ) : effectiveTwoFactorEnabled ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                सक्रिय (Email OTP){isSuperAdmin ? ' — अनिवार्य' : ''}
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-rose-400" /> निष्क्रिय
              </>
            )}
          </div>
          <p className="text-[11px] text-muted">
            {isSuperAdmin
              ? `मास्टर एडमिन के लिए 2FA सदैव लागू रहता है — हर लॉगिन पर ${adminEmail} पर OTP अनिवार्य है और इसे निष्क्रिय किया नहीं जा सकता।`
              : effectiveTwoFactorEnabled
                ? `हर लॉगिन पर ${adminEmail} पर 6-अंकीय OTP अनिवार्य है।`
                : 'सक्रिय करें तो पासवर्ड के बाद हर लॉगिन पर ईमेल OTP भी माँगा जाएगा।'}
          </p>

          {!isSuperAdmin && effectiveTwoFactorEnabled !== null && (
            <div className="space-y-2">
              {effectiveTwoFactorEnabled ? (
                !showDisableBox ? (
                  <button
                    type="button"
                    disabled={is2faBusy}
                    onClick={() => setShowDisableBox(true)}
                    className="w-full px-3 py-1.5 rounded-xl text-[11px] font-semibold border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
                  >
                    2FA निष्क्रिय करें
                  </button>
                ) : (
                  <div className="space-y-2 rounded-xl border border-rose-500/30 p-2.5">
                    <input
                      type="password"
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="वर्तमान पासवर्ड"
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-background border border-line-strong text-foreground outline-none focus:border-rose-500"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={is2faBusy || !disablePassword}
                        onClick={() => void handleDisableTwoFactor()}
                        className="flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-500 text-white hover:bg-rose-400 disabled:opacity-50 cursor-pointer"
                      >
                        {is2faBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : 'पुष्टि करें'}
                      </button>
                      <button
                        type="button"
                        disabled={is2faBusy}
                        onClick={() => { setShowDisableBox(false); setDisablePassword(''); }}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-line-strong text-text-soft hover:border-muted disabled:opacity-50 cursor-pointer"
                      >
                        रद्द
                      </button>
                    </div>
                  </div>
                )
              ) : showEnableReauth ? (
                <div className="space-y-2 rounded-xl border border-amber-500/30 p-2.5">
                  <label className="sr-only" htmlFor="enable-2fa-reauth-password">
                    खाता पासवर्ड (पुनः प्रमाणीकरण)
                  </label>
                  <input
                    id="enable-2fa-reauth-password"
                    type="password"
                    value={enablePassword}
                    onChange={(e) => setEnablePassword(e.target.value)}
                    placeholder="वर्तमान पासवर्ड (पुनः प्रमाणीकरण)"
                    aria-label="खाता पासवर्ड (पुनः प्रमाणीकरण)"
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-background border border-line-strong text-foreground outline-none focus:border-amber-500"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={is2faBusy || !enablePassword}
                      onClick={() => void handleEnableTwoFactor(enablePassword)}
                      className="flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500 text-black hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                    >
                      {is2faBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : 'प्रमाणित करें व सक्रिय करें'}
                    </button>
                    <button
                      type="button"
                      disabled={is2faBusy}
                      onClick={() => { setShowEnableReauth(false); setEnablePassword(''); }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-line-strong text-text-soft hover:border-muted disabled:opacity-50 cursor-pointer"
                    >
                      रद्द
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={is2faBusy}
                  onClick={() => void handleEnableTwoFactor()}
                  className="w-full px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-500 text-black hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {is2faBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin mx-auto" /> : '2FA सक्रिय करें (Email OTP)'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
            <Lock className="w-4 h-4" />
            <span>ब्रूट-फोर्स प्रिवेंशन गार्ड</span>
          </div>
          <div className="text-sm font-semibold text-foreground">सक्रिय (Rate Limiter Armed)</div>
          <p className="text-[11px] text-muted">5 लगातार असफल प्रयासों पर खाता 15 मिनट के लिए ऑटो-लॉक हो जाता है।</p>
        </div>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
            <ShieldCheck className="w-4 h-4" />
            <span>कुल सक्रिय सत्र</span>
          </div>
          <div className="text-sm font-semibold text-foreground">{sessions.length} डिवाइस ऑनलाइन</div>
          <p className="text-[11px] text-muted">30-दिवसीय सुरक्षित रिफ्रेश टोकन चक्र पर आधारित।</p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'sessions' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-muted hover:text-foreground'}`}
        >
          <Laptop className="w-3.5 h-3.5" /> सक्रिय सत्र ({sessions.length})
        </button>
        <button
          onClick={() => setActiveTab('ip-perimeter')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'ip-perimeter' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-muted hover:text-foreground'}`}
        >
          <Globe className="w-3.5 h-3.5" /> IP परिधि सुरक्षा
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'audit' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-muted hover:text-foreground'}`}
        >
          <Shield className="w-3.5 h-3.5" /> सुरक्षा ऑडिट ट्रेल
        </button>
        <button
          onClick={() => setActiveTab('credentials')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'credentials' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'text-muted hover:text-foreground'}`}
        >
          <Key className="w-3.5 h-3.5" /> पासवर्ड व क्रेडेंशियल
        </button>
      </div>

      {/* Tab 1: Active Sessions List */}
      {activeTab === 'sessions' && (
        <div className="rounded-2xl bg-surface border border-line/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-line/80 flex items-center justify-between">
            <h3 className="text-xs font-bold text-foreground tracking-wide uppercase">सक्रिय डिवाइसेज एवं लॉगिन इतिहास</h3>
            <span className="text-[11px] text-muted font-mono">Total: {sessions.length}</span>
          </div>

          {sessions.length === 0 && !isLoading ? (
            <div className="p-8 text-center text-xs text-muted">कोई अन्य सक्रिय सत्र नहीं मिला।</div>
          ) : (
            <div className="divide-y divide-line/60">
              {sessions.map((s, idx) => (
                <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface/30 transition">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-background border border-line flex items-center justify-center text-muted shrink-0">
                      {s.deviceSummary.includes('Mobile') || s.deviceSummary.includes('iPhone') ? (
                        <Smartphone className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Laptop className="w-4 h-4 text-sky-400" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-foreground">{s.deviceSummary}</span>
                        {idx === 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-medium">
                            वर्तमान उपकरण (This Session)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted mt-1 font-mono">
                        <span>IP: {s.ipAddress}</span>
                        <span>•</span>
                        <span>लॉगिन: {new Date(s.createdAt).toLocaleString('hi-IN')}</span>
                      </div>
                    </div>
                  </div>

                  {idx !== 0 && (
                    <button
                      onClick={() => handleRevokeSession(s.id)}
                      className="self-end sm:self-center px-3 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] flex items-center gap-1 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> समाप्त करें
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: IP Perimeter Guard */}
      {activeTab === 'ip-perimeter' && <SecurityIpPerimeter token={token} />}

      {/* Tab 3: Security Audit Logs */}
      {activeTab === 'audit' && <SecurityAuditTable token={token} />}

      {/* Tab 4: Password & Credentials */}
      {activeTab === 'credentials' && <SecurityCredentialsForm token={token} adminEmail={adminEmail} />}
    </div>
  );
}
