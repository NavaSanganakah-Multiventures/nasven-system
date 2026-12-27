'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck, ShieldAlert, Globe, KeyRound, CheckCircle2, AlertTriangle, RefreshCw, Copy, Check, Search } from 'lucide-react';
import { adminApi, AdminIpPerimeterStatus, AdminIpTestResult } from '@/lib/admin-api';

interface SecurityIpPerimeterProps {
  token: string | null;
}

export function SecurityIpPerimeter({ token }: SecurityIpPerimeterProps) {
  const [status, setStatus] = useState<AdminIpPerimeterStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [testIpInput, setTestIpInput] = useState('');
  const [testResult, setTestResult] = useState<AdminIpTestResult | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchStatus = async (isCancelled?: () => boolean) => {
    if (!token) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await adminApi.getIpPerimeter(token);
      if (isCancelled?.()) return;
      if (res.success && res.data) {
        setStatus(res.data);
      } else {
        setErrorMessage(res.error?.message || 'IP परिधि स्थिति प्राप्त करने में विफलता।');
      }
    } catch {
      if (isCancelled?.()) return;
      setErrorMessage('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      if (!isCancelled?.()) setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchStatus(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleCopyIp = () => {
    if (status?.clientIp) {
      navigator.clipboard.writeText(status.clientIp);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleTestIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !testIpInput.trim()) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await adminApi.testIp(token, testIpInput.trim());
      if (res.success && res.data) {
        setTestResult(res.data);
      } else {
        setErrorMessage(res.error?.message || 'IP परीक्षण में विफलता।');
      }
    } catch {
      setErrorMessage('परीक्षण के दौरान नेटवर्क त्रुटि आई।');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          {errorMessage}
        </div>
      )}

      {/* Top Banner & Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">आपकी वर्तमान कनेक्टेड IP</span>
            <Globe className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex items-center gap-2">
            <code className="text-base font-bold text-amber-400 font-mono">{status?.clientIp || '127.0.0.1'}</code>
            <button
              onClick={handleCopyIp}
              className="p-1.5 rounded-lg bg-line hover:bg-line-strong text-text-soft transition"
              title="IP कॉपी करें"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[11px] text-muted">Cloudflare एवं आंतरिक प्रॉक्सी द्वारा अधिप्रमाणित।</p>
        </div>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">परिधि सुरक्षा स्थिति (Perimeter)</span>
            {status?.isEnforced ? <ShieldAlert className="w-4 h-4 text-emerald-400" /> : <ShieldCheck className="w-4 h-4 text-amber-400" />}
          </div>
          <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
            {status?.isEnforced ? (
              <span className="text-emerald-400">सशस्त्र एवं सक्रिय (Armed & Restricted)</span>
            ) : (
              <span className="text-amber-400">विकास मोड (Permissive / Wildcard)</span>
            )}
          </div>
          <p className="text-[11px] text-muted">
            {status?.isEnforced ? 'केवल निर्दिष्ट नेटवर्क/CIDR से ही एक्सेस अनुमत है।' : 'सभी नेटवर्क से एक्सेस खुला है (* allowlist)।'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">आपातकालीन रेस्क्यू-की (Rescue Key)</span>
            <KeyRound className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
            {status?.rescueKeyConfigured ? (
              <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> कॉन्फ़िगर है (Armed)</span>
            ) : (
              <span className="text-rose-400 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> अनुपस्थित (Unset)</span>
            )}
          </div>
          <p className="text-[11px] text-muted">यात्रा या डाइनैमिक ISP के समय आपातकालीन बायपास सुरक्षा।</p>
        </div>
      </div>

      {/* Rules & Tester Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Rules List */}
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">सक्रिय IP नेटवर्क नियम (Active Allowlist)</h3>
            <button
              onClick={() => void fetchStatus()}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-lg bg-surface border border-line text-muted hover:text-foreground text-xs flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} /> रीफ्रेश
            </button>
          </div>
          <div className="space-y-2">
            {status?.allowedIps.map((ipPattern, idx) => (
              <div key={idx} className="p-2.5 rounded-xl bg-surface/60 border border-line/80 flex items-center justify-between text-xs">
                <span className="font-mono text-amber-400 font-semibold">{ipPattern}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px]">
                  {ipPattern.includes('/') ? 'CIDR सबनेट' : ipPattern === '*' ? 'वाइल्डकार्ड' : 'निश्चित IP'}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted leading-relaxed">
            नियम VPS के <code className="text-amber-300">ADMIN_ALLOWED_IPS</code> पर्यावरण चर से सीधे लोड होते हैं। लूपबैक IP (<code className="text-text-soft">127.0.0.1, ::1</code>) सदैव सुरक्षित रूप से अनुमत रहते हैं।
          </p>
        </div>

        {/* Live IP Simulator */}
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <h3 className="text-sm font-bold text-foreground">लाइव IP सिम्युलेटर एवं टेस्टर (IP Guard Simulator)</h3>
          <p className="text-xs text-muted">
            नया नेटवर्क या मोबाइल हॉटस्पॉट जोड़ने से पहले यह जाँचें कि वह सक्रिय परिधि नियमों से पास होगा या ब्लॉक।
          </p>
          <form onSubmit={handleTestIp} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="उदा. 103.21.54.10 या 198.51.100.45"
                value={testIpInput}
                onChange={(e) => setTestIpInput(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-xl bg-surface border border-line text-foreground text-xs font-mono focus:border-amber-500/50 outline-none"
              />
              <button
                type="button"
                onClick={() => status?.clientIp && setTestIpInput(status.clientIp)}
                className="px-3 py-2 rounded-xl bg-surface border border-line text-muted hover:text-foreground text-xs whitespace-nowrap"
              >
                वर्तमान IP
              </button>
            </div>
            <button
              type="submit"
              disabled={isTesting || !testIpInput.trim()}
              className="w-full py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" /> {isTesting ? 'जाँच हो रही है...' : 'IP एक्सेस अनुमति जाँचें'}
            </button>
          </form>

          {testResult && (
            <div className={`p-3 rounded-xl border text-xs flex items-center justify-between ${testResult.isAllowed ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
              <div className="flex items-center gap-2">
                {testResult.isAllowed ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-rose-400" />}
                <span>
                  IP <strong>{testResult.testIp}</strong>: {testResult.isAllowed ? 'एक्सेस अनुमत है (ALLOWED)' : 'प्रवेश निषिद्ध रहेगा (BLOCKED - 403)'}
                </span>
              </div>
              <span className="font-mono text-[10px] opacity-80">{testResult.matchedRule}</span>
            </div>
          )}
        </div>
      </div>

      {/* Emergency Rescue Protocol Guidance */}
      <div className="p-5 rounded-2xl bg-surface border border-amber-500/20 space-y-3">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
          <KeyRound className="w-4 h-4" />
          <span>संविधान नियम 02.9: आपातकालीन रेस्क्यू-की प्रोटोकॉल (Emergency Rescue Protocol)</span>
        </div>
        <p className="text-xs text-text-soft leading-relaxed">
          यदि आप यात्रा में हैं और आपका नेटवर्क IP बदल गया है, तो आप अपने निर्धारित आपातकालीन रेस्क्यू की (<code className="text-amber-400">ADMIN_EMERGENCY_KEY</code>) का उपयोग करके सीधे प्रवेश प्राप्त कर सकते हैं:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-surface border border-line space-y-1">
            <span className="text-muted text-[11px] block">विधि 1: HTTP Header</span>
            <code className="text-sky-300">x-admin-rescue-key: &lt;YOUR_SECRET_KEY&gt;</code>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-line space-y-1">
            <span className="text-muted text-[11px] block">विधि 2: URL Query Parameter</span>
            <code className="text-sky-300">https://admin.nasven.com/?admin_rescue_key=&lt;KEY&gt;</code>
          </div>
        </div>
        <p className="text-[11px] text-muted">
          रेस्क्यू-की केवल IP परिधि को बायपास करती है; पासवर्ड एवं 2FA ईमेल OTP सत्यापन अनिवार्य रूप से यथावत रहेगा।
        </p>
      </div>
    </div>
  );
}
