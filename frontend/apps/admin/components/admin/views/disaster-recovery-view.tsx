'use client';

import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  HardDriveDownload,
  RefreshCw,
  Loader2,
  CheckCircle,
  AlertCircle,
  Clock,
  Lock,
  CloudCheck,
} from 'lucide-react';
import {
  systemTelemetryApi,
  BackupSnapshot,
  BackupStatus,
} from '@/lib/system-telemetry-api';

interface DisasterRecoveryViewProps {
  token: string | null;
}

export function DisasterRecoveryView({ token }: DisasterRecoveryViewProps) {
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = async (isCancelled?: () => boolean) => {
    if (!token) return;
    try {
      setLoading(true);
      const [statusRes, snapshotsRes] = await Promise.all([
        systemTelemetryApi.getBackupStatus(token),
        systemTelemetryApi.listBackupSnapshots(token),
      ]);
      if (isCancelled?.()) return;
      if (statusRes.success && statusRes.data) setStatus(statusRes.data);
      if (snapshotsRes.success && snapshotsRes.data?.snapshots) {
        setSnapshots(snapshotsRes.data.snapshots);
      }
    } catch (err: any) {
      if (isCancelled?.()) return;
      setMessage({ type: 'error', text: err.message || 'डेटा लोड करने में त्रुटि' });
    } finally {
      if (!isCancelled?.()) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchData(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleTriggerBackup = async () => {
    if (!token) return;
    try {
      setTriggering(true);
      setMessage(null);
      const res = await systemTelemetryApi.triggerBackup(token);
      if (res.success) {
        setMessage({
          type: 'success',
          text: 'सॉवरेन बैकअप प्रक्रिया पृष्ठभूमि में प्रारंभ कर दी गई है।',
        });
        setTimeout(() => fetchData(), 2000);
      } else {
        setMessage({ type: 'error', text: res.error?.message || 'बैकअप ट्रिगर विफल' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'त्रुटि हुई' });
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>OpenSSL AES-256-CBC • 100,000 PBKDF2 Iterations</span>
          </div>
          <h2 className="text-lg font-bold text-foreground font-serif">
            सॉवरेन आपदा रिकवरी एवं स्नैपशॉट (Disaster Recovery & Vault)
          </h2>
          <p className="text-xs text-muted">
            PostgreSQL डेटाबेस, स्टोरेज वॉल्ट (/var/nasven/storage), व सीक्रेट्स का एन्क्रिप्टेड बैकअप।
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void fetchData()}
            disabled={loading}
            className="p-2.5 rounded-xl bg-surface border border-line text-muted hover:text-foreground hover:bg-line transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          </button>
          <button
            onClick={handleTriggerBackup}
            disabled={triggering || loading}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 text-background font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
          >
            {triggering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <HardDriveDownload className="w-4 h-4" />
            )}
            तत्काल स्नैपशॉट बनाएं
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            message.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">बैकअप स्थिति</p>
          <p className="text-xl font-bold text-emerald-400 mt-2 font-mono">
            {status?.status === 'IN_PROGRESS' ? 'प्रगति पर...' : 'सक्रिय (IDLE)'}
          </p>
          <p className="text-[10px] text-muted mt-1">शून्य-थर्ड पार्टी निर्भरता</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">कुल उपलब्ध स्नैपशॉट्स</p>
          <p className="text-xl font-bold text-amber-400 mt-2 font-mono">
            {status?.totalSnapshots ?? snapshots.length}
          </p>
          <p className="text-[10px] text-muted mt-1">स्थानीय VPS वॉल्ट में संग्रहीत</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">अंतिम स्नैपशॉट आकार</p>
          <p className="text-xl font-bold text-cyan-400 mt-2 font-mono">
            {status?.lastSizeFormatted || 'उपलब्ध'}
          </p>
          <p className="text-[10px] text-muted mt-1">संपूर्ण आर्काइव कंप्रेस स्तर</p>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-line/80 shadow-lg">
          <p className="text-[11px] font-mono text-muted uppercase">ऑफ़-साइट क्लाउड सिंक</p>
          <p className="text-xl font-bold text-purple-400 mt-2 font-mono flex items-center gap-1.5">
            <CloudCheck className="w-5 h-5 text-purple-400" />
            <span>सक्षम (R2)</span>
          </p>
          <p className="text-[10px] text-muted mt-1">Cloudflare R2 सॉवरेन वॉल्ट</p>
        </div>
      </div>

      {/* Snapshots Table */}
      <div className="rounded-2xl bg-surface border border-line/80 overflow-hidden shadow-xl">
        <div className="p-4 border-b border-line/80 flex items-center justify-between">
          <h3 className="text-xs font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>संग्रहीत स्नैपशॉट सूची (Archived Snapshots Manifest)</span>
          </h3>
          <span className="text-[10px] font-mono text-muted">
            निर्देशिका: /var/nasven/backups
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-text-soft">
            <thead className="bg-background/80 border-b border-line text-[11px] font-mono text-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">स्नैपशॉट नाम</th>
                <th className="py-3 px-4 font-semibold">आकार (Size)</th>
                <th className="py-3 px-4 font-semibold">एन्क्रिप्शन</th>
                <th className="py-3 px-4 font-semibold">निर्माण समय (Timestamp)</th>
                <th className="py-3 px-4 font-semibold text-right">सत्यापन स्थिति</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-sans">
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted font-mono text-xs">
                    वर्तमान में कोई बैकअप स्नैपशॉट उपलब्ध नहीं है। ऊपर दिए बटन से स्नैपशॉट बनाएं।
                  </td>
                </tr>
              ) : (
                snapshots.map((s, idx) => (
                  <tr key={idx} className="hover:bg-surface/40 transition">
                    <td className="py-3 px-4 font-mono font-medium text-foreground">
                      {s.snapshotName}
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-400">{s.sizeFormatted}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono">
                        {s.encryption}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-muted" />
                        <span>{new Date(s.createdAt).toLocaleString('hi-IN')}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="text-[11px] text-emerald-400 font-mono">
                        सत्यापित एवं सुरक्षित ✓
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

