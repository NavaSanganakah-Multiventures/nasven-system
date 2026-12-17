'use client';

import React, { useState } from 'react';
import { X, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { adminApi } from '@/lib/admin-api';

interface TestSmtpModalProps {
  isOpen: boolean;
  token: string;
  onClose: () => void;
}

export function TestSmtpModal({ isOpen, token, onClose }: TestSmtpModalProps) {
  const [targetEmail, setTargetEmail] = useState('dheetantra@nasven.com');
  const [isTesting, setIsTesting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  if (!isOpen) return null;

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setResult(null);

    try {
      const res = await adminApi.testSmtpPing(token, targetEmail);
      if (res.success) {
        setResult({
          success: true,
          message: res.message || `डायग्नोस्टिक पिंग सफल! ${targetEmail} पर परीक्षण ईमेल प्रेषित की गई।`,
        });
      } else {
        setResult({
          success: false,
          message: res.error?.message || 'SMTP हैंडशेक विफल रहा। क्रेडेंशियल्स व पोर्ट की जांच करें।',
        });
      }
    } catch (err: any) {
      setResult({ success: false, message: err.message || 'नेटवर्क कनेक्शन त्रुटि।' });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-surface border border-amber-500/30 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <h3 className="text-base font-bold text-foreground font-serif">SMTP डायग्नोस्टिक पिंग</h3>
            <p className="text-[11px] text-muted">लाइव ईमेल हैंडशेक व डिलीवरी का परीक्षण करें।</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-line transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {result && (
          <div
            className={`p-3 rounded-xl text-xs flex items-start gap-2.5 ${
              result.success
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/10 border border-rose-500/30 text-rose-400'
            }`}
          >
            {result.success ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <p className="leading-relaxed">{result.message}</p>
          </div>
        )}

        <form onSubmit={handleTest} className="space-y-4">
          <div>
            <label className="block text-[11px] text-text-soft mb-1 font-medium">
              प्राप्तकर्ता ईमेल पता (Target Recipient Email)
            </label>
            <input
              type="email"
              required
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              placeholder="recipient@example.com"
              className="w-full px-3 py-2 bg-background border border-line rounded-xl text-xs text-foreground focus:outline-none focus:border-amber-500/50"
            />
            <p className="text-[10px] text-muted mt-1">
              इस पते पर तुरंत एक परीक्षण संदेश (Test Delivery) भेजा जाएगा।
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-surface hover:bg-line text-text-soft text-xs font-semibold transition cursor-pointer"
            >
              बंद करें
            </button>
            <button
              type="submit"
              disabled={isTesting}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 text-background font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isTesting ? 'हैंडशेक परीक्षण जारी है...' : 'परीक्षण ईमेल भेजें'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
