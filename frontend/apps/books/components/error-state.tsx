'use client';

import { useState } from 'react';
import { AlertTriangle, RefreshCw, Building2, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { booksApi } from '@/lib/api';

export function ErrorState({
  title = 'The ledger could not be loaded',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  const [activating, setActivating] = useState(false);
  const isStudentBlocked = message.includes('STUDENT') || message.includes('Role STUDENT is not permitted');

  const handleActivateBusiness = async () => {
    try {
      setActivating(true);
      await booksApi.ensureBusinessOrg();
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'व्यापार खाता सक्रिय करने में विफल।');
      setActivating(false);
    }
  };

  return (
    <Card className={className}>
      <div className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-danger/20 bg-danger/10">
          <AlertTriangle className="h-5 w-5 text-danger" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-100">
            {isStudentBlocked ? 'व्यापार खाता (Business Workspace) आवश्यक है' : title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">
            {isStudentBlocked
              ? 'आप वर्तमान में विद्यालय/LMS में विद्यार्थी (STUDENT) रोल में हैं। Books में अपना बहीखाता (Ledger) और GST इनवॉइसिंग चलाने हेतु 1-क्लिक में अपना व्यक्तिगत व्यापार (OWNER) सक्रिय करें।'
              : message}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isStudentBlocked ? (
            <Button
              variant="primary"
              size="sm"
              disabled={activating}
              onClick={handleActivateBusiness}
              className="bg-brass-400 text-ink-950 hover:bg-brass-300"
            >
              {activating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Building2 className="h-3.5 w-3.5 mr-1" />}
              <span>व्यापार सक्रिय करें (1-क्लिक OWNER)</span>
            </Button>
          ) : null}
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              पुनः प्रयास
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
