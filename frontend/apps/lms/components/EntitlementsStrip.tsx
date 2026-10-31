'use client';

import Link from 'next/link';
import { EntitlementsData } from '@/lib/api-plans';

/** Dashboard ka plan/quota strip — manager ko current plan aur usage dikhata hai */
export function EntitlementsStrip({ entitlements }: { entitlements: EntitlementsData }) {
  return (
    <div className="px-4 py-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="text-slate-300">
        प्लान: <span className="text-amber-300 font-semibold">{entitlements.planName}</span>
      </span>
      <span className="text-slate-400 font-mono">
        पाठ्यक्रम: {entitlements.quotas.courses.used}/
        {entitlements.quotas.courses.unlimited ? '∞' : entitlements.quotas.courses.max}
      </span>
      <span className="text-slate-400 font-mono">
        छात्र: {entitlements.quotas.students.used}/
        {entitlements.quotas.students.unlimited ? '∞' : entitlements.quotas.students.max}
      </span>
      <Link href="/plans" className="ml-auto text-amber-400 hover:underline font-semibold">
        योजना बदलें →
      </Link>
    </div>
  );
}