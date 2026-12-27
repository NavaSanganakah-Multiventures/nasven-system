'use client';

import { useState, useEffect } from 'react';
import { Shield, AlertTriangle, CheckCircle, RefreshCw, Smartphone, Laptop, Lock, Key } from 'lucide-react';
import { adminApi, AdminAuditLog } from '@/lib/admin-api';

interface SecurityAuditTableProps {
  token: string | null;
}

export function SecurityAuditTable({ token }: SecurityAuditTableProps) {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchLogs = async (isCancelled?: () => boolean) => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await adminApi.getSecurityAuditLogs(token, 40);
      if (isCancelled?.()) return;
      if (res.success && res.data?.logs) {
        setLogs(res.data.logs);
      }
    } catch {
      // Handled silently
    } finally {
      if (!isCancelled?.()) setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchLogs(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const getEventBadge = (eventType: string, severity: string) => {
    switch (eventType) {
      case 'LOGIN_SUCCESS':
      case '2FA_VERIFIED':
        return { label: 'सफल सत्यापन (Success)', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: CheckCircle };
      case 'LOGIN_FAILED':
      case '2FA_FAILED':
        return { label: 'असफल प्रयास (Failed Attempt)', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: AlertTriangle };
      case 'RATE_LIMIT_LOCKOUT':
        return { label: 'सुरक्षा लॉकआउट (Armed Lockout)', color: 'bg-red-600/20 text-red-300 border-red-500/40', icon: Lock };
      case '2FA_CHALLENGE':
        return { label: '2FA OTP प्रेषित (Dispatched)', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: Key };
      case 'PASSWORD_CHANGED':
        return { label: 'पासवर्ड अपडेट (Password Changed)', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: Lock };
      case 'SESSION_REVOKED':
      case 'SESSION_REVOKED_OTHERS':
        return { label: 'सत्र निरस्त (Revoked)', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: Shield };
      default:
        return { label: eventType, color: severity === 'CRITICAL' ? 'bg-red-500/10 text-red-400' : 'bg-line text-text-soft', icon: Shield };
    }
  };

  return (
    <div className="rounded-2xl bg-surface border border-line/80 overflow-hidden space-y-0">
      <div className="px-5 py-4 border-b border-line/80 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-foreground tracking-wide uppercase">सुरक्षा ऑडिट ट्रेल (Immutable Security Audit Trail)</h3>
          <p className="text-[11px] text-muted">लॉगिन, 2FA चुनौतियाँ, ब्रूट-फोर्स सुरक्षा एवं सत्र इतिहास।</p>
        </div>
        <button
          onClick={() => void fetchLogs()}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-xl bg-surface border border-line text-text-soft hover:text-foreground text-xs flex items-center gap-1.5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> रीफ्रेश
        </button>
      </div>

      {logs.length === 0 && !isLoading ? (
        <div className="p-8 text-center text-xs text-muted">कोई सुरक्षा ऑडिट लॉग उपलब्ध नहीं है।</div>
      ) : (
        <div className="divide-y divide-line/60 max-h-[460px] overflow-y-auto">
          {logs.map((log) => {
            const badge = getEventBadge(log.eventType, log.severity);
            const Icon = badge.icon;
            const isMobile = log.deviceSummary.includes('Mobile') || log.deviceSummary.includes('iPhone');

            return (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface/30 transition">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-background border border-line flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-text-soft" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold flex items-center gap-1 ${badge.color}`}>
                        {badge.label}
                      </span>
                      <span className="text-xs font-mono text-text-soft">{log.email}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted mt-1">
                      <span className="flex items-center gap-1 text-text-soft">
                        {isMobile ? <Smartphone className="w-3 h-3 text-amber-400" /> : <Laptop className="w-3 h-3 text-sky-400" />}
                        {log.deviceSummary}
                      </span>
                      <span>•</span>
                      <span className="font-mono text-muted">IP: {log.ipAddress}</span>
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-muted font-mono text-right shrink-0">
                  {new Date(log.createdAt).toLocaleString('hi-IN')}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
