'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import {
  createMyAstrologerService,
  deleteMyAstrologerService,
  listMyAstrologerServices,
  updateMyAstrologerService,
  type AstrologerService,
} from '@/lib/astrologers';
import type { ConsultationMode } from '@/lib/consultations';

const MODES: Array<{ value: ConsultationMode; label: string }> = [
  { value: 'call', label: 'फ़ोन कॉल' },
  { value: 'video', label: 'वीडियो कॉल' },
  { value: 'in_person', label: 'प्रत्यक्ष भेंट' },
];

interface Draft {
  id?: string;
  title: string;
  description: string;
  durationMinutes: number;
  feeRupees: number;
  modes: ConsultationMode[];
}

const EMPTY_DRAFT: Draft = {
  title: '',
  description: '',
  durationMinutes: 30,
  feeRupees: 0,
  modes: ['call'],
};

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

export default function ServiceManager() {
  const [services, setServices] = useState<AstrologerService[]>([]);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    const res = await listMyAstrologerServices();
    setLoading(false);
    if (res.success && res.data?.services) {
      setServices(res.data.services);
      setError('');
    } else {
      setError(res.error?.message || 'सेवाएँ लोड नहीं हो सकीं।');
    }
  };

  useEffect(() => {
    let active = true;
    listMyAstrologerServices().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.services) {
        setServices(res.data.services);
        setError('');
      } else {
        setError(res.error?.message || 'सेवाएँ लोड नहीं हो सकीं।');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const startNew = () => {
    setDraft(EMPTY_DRAFT);
    setNotice('');
  };

  const startEdit = (svc: AstrologerService) => {
    setDraft({
      id: svc.id,
      title: svc.title,
      description: svc.description || '',
      durationMinutes: svc.duration_minutes,
      feeRupees: Math.round(svc.fee_paise / 100),
      modes: svc.supported_modes.length ? svc.supported_modes : ['call'],
    });
    setNotice('');
  };

  const toggleMode = (mode: ConsultationMode) => {
    setDraft((prev) => ({
      ...prev,
      modes: prev.modes.includes(mode)
        ? prev.modes.filter((m) => m !== mode)
        : [...prev.modes, mode],
    }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim() || undefined,
      durationMinutes: Number(draft.durationMinutes) || 30,
      feePaise: Math.round(Number(draft.feeRupees) * 100) || 0,
      supportedModes: draft.modes,
    };
    const res = draft.id
      ? await updateMyAstrologerService(draft.id, payload)
      : await createMyAstrologerService(payload);
    setSaving(false);
    if (res.success) {
      setNotice(draft.id ? 'सेवा अपडेट हुई।' : 'नई सेवा जुड़ गई।');
      setDraft(EMPTY_DRAFT);
      void load();
    } else {
      setError(res.error?.message || 'सेवा सहेजी नहीं जा सकी।');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('इस सेवा को हटाना है? पुराने अपॉइंटमेंट सुरक्षित रहेंगे।')) return;
    setError('');
    const res = await deleteMyAstrologerService(id);
    if (res.success) {
      setNotice('सेवा हटा दी गई।');
      if (draft.id === id) setDraft(EMPTY_DRAFT);
      void load();
    } else {
      setError(res.error?.message || 'सेवा हटाई नहीं जा सकी।');
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">मेरी सेवाएँ</h2>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
          >
            <Plus className="h-3.5 w-3.5" /> नई सेवा
          </button>
        </div>

        {loading && <p className="mt-3 text-xs text-slate-400">लोड हो रहा है…</p>}
        {!loading && services.length === 0 && (
          <p className="mt-3 text-xs text-slate-400">अभी कोई सेवा नहीं है। नीचे फ़ॉर्म से जोड़ें।</p>
        )}

        <div className="mt-3 space-y-2">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3"
            >
              <div className="text-xs">
                <p className="font-semibold text-white">{svc.title}</p>
                <p className="mt-0.5 text-slate-400">
                  ₹{Math.round(svc.fee_paise / 100).toLocaleString('en-IN')} • {svc.duration_minutes} मिनट •{' '}
                  {svc.supported_modes.join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(svc)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-500"
                  aria-label="संपादित करें"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(svc.id)}
                  className="rounded-lg border border-slate-700 p-1.5 text-red-300 hover:border-red-500"
                  aria-label="हटाएँ"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <h3 className="text-sm font-bold text-white">{draft.id ? 'सेवा संपादित करें' : 'नई सेवा जोड़ें'}</h3>

        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">सेवा का नाम *</span>
          <input
            className={inputCls}
            value={draft.title}
            onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
            placeholder="जैसे: विवाह मिलान परामर्श"
            maxLength={160}
            required
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">विवरण</span>
          <textarea
            className={`${inputCls} min-h-20`}
            value={draft.description}
            onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
            maxLength={2000}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">अवधि (मिनट) *</span>
            <input
              type="number"
              min={10}
              max={240}
              className={inputCls}
              value={draft.durationMinutes}
              onChange={(e) => setDraft((p) => ({ ...p, durationMinutes: Number(e.target.value) }))}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">शुल्क (₹) *</span>
            <input
              type="number"
              min={0}
              max={100000}
              className={inputCls}
              value={draft.feeRupees}
              onChange={(e) => setDraft((p) => ({ ...p, feeRupees: Number(e.target.value) }))}
              required
            />
          </label>
        </div>

        <div>
          <span className="mb-1 block text-xs text-slate-300">माध्यम *</span>
          <div className="flex flex-wrap gap-2">
            {MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                onClick={() => toggleMode(mode.value)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  draft.modes.includes(mode.value)
                    ? 'border-amber-500 bg-amber-500 text-black'
                    : 'border-slate-700 bg-slate-950 text-slate-300'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}
        {notice && <p className="text-xs text-emerald-300">{notice}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving || draft.modes.length === 0}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? 'सहेजा जा रहा है…' : draft.id ? 'सेवा अपडेट करें' : 'सेवा जोड़ें'}
          </button>
          {draft.id && (
            <button
              type="button"
              onClick={() => setDraft(EMPTY_DRAFT)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300"
            >
              रद्द करें
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
