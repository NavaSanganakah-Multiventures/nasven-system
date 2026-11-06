'use client';

import { useState } from 'react';
import ToolShell from '@/components/ToolShell';
import BirthDetailsForm from '@/components/BirthDetailsForm';
import { generateDeepReport, getReportStatus } from '@/lib/tools';
import type { BirthInput } from '@/lib/types';
import {
  FileText,
  Download,
  Loader2,
  Sparkles,
  ShieldCheck,
  Gem,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function DeepReportToolPage() {
  const [nativeName, setNativeName] = useState('जिज्ञासु जातक');
  const [loading, setLoading] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [error, setError] = useState('');
  const [reportData, setReportData] = useState<any>(null);
  const [pdfJob, setPdfJob] = useState<{
    jobId: string;
    status: string;
    downloadUrl: string | null;
  } | null>(null);

  const runCalculation = async (birth: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const res = await generateDeepReport({
        ...birth,
        nativeName,
        exportPdf: false,
      });

      if (res.success && res.data) {
        setReportData(res.data);
      } else {
        setError(res.error?.message || 'रिपोर्ट गणना विफल रही।');
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setLoading(false);
    }
  };

  const runPdfExport = async (birth: BirthInput) => {
    setPdfGenerating(true);
    setError('');
    setPdfJob(null);
    try {
      const res = await generateDeepReport({
        ...birth,
        nativeName,
        exportPdf: true,
      });

      if (res.success && res.data && res.data.jobId) {
        const jobId = res.data.jobId;
        if (res.data.report) {
          setReportData(res.data.report);
        }
        setPdfJob({
          jobId,
          status: 'PENDING',
          downloadUrl: null,
        });

        // Poll job status until completed
        let attempts = 0;
        const interval = setInterval(async () => {
          attempts++;
          try {
            const statusRes = await getReportStatus(jobId);
            if (statusRes.success && statusRes.data) {
              setPdfJob({
                jobId,
                status: statusRes.data.status,
                downloadUrl: statusRes.data.downloadUrl,
              });

              if (statusRes.data.status === 'COMPLETED' || statusRes.data.status === 'FAILED') {
                clearInterval(interval);
                setPdfGenerating(false);
              }
            }
          } catch {
            // Keep polling
          }

          if (attempts > 30) {
            clearInterval(interval);
            setPdfGenerating(false);
          }
        }, 1500);
      } else {
        setError(res.error?.message || 'PDF निर्माण प्रक्रिया प्रारंभ नहीं हो सकी।');
        setPdfGenerating(false);
      }
    } catch {
      setError('सर्वर से संपर्क नहीं हो सका।');
      setPdfGenerating(false);
    }
  };

  return (
    <ToolShell
      title="सम्पूर्ण वैदिक जन्मपत्रिका एवं विस्तृत कुण्डली रिपोर्ट"
      subtitle="नासा JPL-ग्रेड ग्रहीय स्पष्टता, लग्न, षड्बल, विंशोत्तरी महादशा, योग-दोष एवं रत्न परामर्श।"
    >
      <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900/40 p-5">
        <div className="mb-4">
          <label className="mb-1 block text-xs font-medium text-slate-300">
            जातक का नाम (Native Name):
          </label>
          <input
            type="text"
            value={nativeName}
            onChange={(e) => setNativeName(e.target.value)}
            className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500"
            placeholder="नाम दर्ज करें"
          />
        </div>

        <BirthDetailsForm onSubmit={runCalculation} loading={loading} buttonLabel="विस्तृत गणना देखें" />

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const defaultBirth: BirthInput = {
                year: 1990,
                month: 1,
                day: 1,
                hour: 10,
                minute: 30,
                timezoneOffset: 5.5,
                latitude: 28.6139,
                longitude: 77.209,
              };
              runPdfExport(defaultBirth);
            }}
            disabled={pdfGenerating}
            className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-500 disabled:opacity-50"
          >
            {pdfGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>PDF तैयार हो रहा है...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>PDF जन्मपत्रिका डाउनलोड करें</span>
              </>
            )}
          </button>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>

      {pdfJob && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {pdfJob.status === 'COMPLETED' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : pdfJob.status === 'FAILED' ? (
                <AlertCircle className="h-5 w-5 text-red-400" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
              )}
              <div>
                <h4 className="text-sm font-semibold text-white">
                  {pdfJob.status === 'COMPLETED'
                    ? 'आपकी डिजिटल जन्मपत्रिका PDF सफलतापूर्वक तैयार है!'
                    : pdfJob.status === 'FAILED'
                    ? 'PDF निर्माण में त्रुटि आई।'
                    : 'नासा JPL परिशुद्ध गणना के साथ PDF निर्मित की जा रही है...'}
                </h4>
                <p className="text-xs text-slate-400">कार्य पहचान संख्या (Job ID): {pdfJob.jobId}</p>
              </div>
            </div>

            {pdfJob.downloadUrl && (
              <a
                href={pdfJob.downloadUrl}
                target="_blank"
                rel="noreferrer"
                download
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
              >
                <Download className="h-4 w-4" />
                PDF डाउनलोड करें
              </a>
            )}
          </div>
        </div>
      )}

      {reportData && (
        <div className="space-y-6">
          {/* Summary Box */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="mb-2 text-lg font-bold text-white flex items-center gap-2">
              <FileText className="h-5 w-5 text-amber-400" />
              जातक विवरण: {reportData.nativeName}
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-400">जन्म तिथि:</span>
                <p className="font-semibold text-slate-200">{reportData.dob}</p>
              </div>
              <div>
                <span className="text-slate-400">जन्म समय:</span>
                <p className="font-semibold text-slate-200">{reportData.tob}</p>
              </div>
              <div>
                <span className="text-slate-400">स्थान:</span>
                <p className="font-semibold text-slate-200">{reportData.place}</p>
              </div>
              <div>
                <span className="text-slate-400">लग्न राशि:</span>
                <p className="font-semibold text-amber-400">राशि {reportData.lagnaRashi}</p>
              </div>
            </div>
          </div>

          {/* Gemstones Advice */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                <Gem className="h-4 w-4 text-amber-400" /> मुख्य भाग्य रत्न (Life Stone)
              </h4>
              <p className="mt-1 text-sm font-medium text-slate-100">{reportData.lifeStone}</p>
              <p className="mt-1 text-xs text-slate-400">लग्न व भाग्य भाव को सशक्त बनाने हेतु शास्त्रसम्मत संस्तुति।</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> शुभ कारक रत्न (Benefic Stone)
              </h4>
              <p className="mt-1 text-sm font-medium text-slate-100">{reportData.beneficStone}</p>
              <p className="mt-1 text-xs text-slate-400">स्वास्थ्य, बुद्धि व यश संवर्धन हेतु शुभ रत्न।</p>
            </div>
          </div>

          {/* Yogas & Doshas Summary */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-white">
              <Sparkles className="h-5 w-5 text-amber-400" />
              पत्रिका में उपस्थित कुल शुभ योग: {reportData.totalYogas || 0}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {reportData.yogas?.slice(0, 6).map((y: any, idx: number) => (
                <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-xs">
                  <span className="font-semibold text-amber-300">{y.name}</span>
                  <p className="mt-1 text-slate-400">{y.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
