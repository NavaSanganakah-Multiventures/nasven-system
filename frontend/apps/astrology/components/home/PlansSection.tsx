'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { listPlans } from '@/lib/tools';
import type { PlanRow } from '@/lib/types';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';

type HomePlanRow = PlanRow & { period?: string | null };

export default function PlansSection() {
  const [plans, setPlans] = useState<HomePlanRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPlans()
      .then((res) => {
        if (!cancelled) setPlans(res.success && res.data ? (res.data.plans as HomePlanRow[]) : []);
      })
      .catch(() => {
        if (!cancelled) setPlans([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const uniquePlans = useMemo(() => {
    if (!plans) return null;
    const byName = new Map<string, HomePlanRow>();
    for (const row of plans) {
      const existing = byName.get(row.name);
      if (!existing || row.period === 'monthly') {
        byName.set(row.name, row);
      }
    }
    return Array.from(byName.values());
  }, [plans]);

  if (uniquePlans !== null && uniquePlans.length === 0) return null;

  return (
    <section aria-labelledby="plans-heading" className="space-y-6">
      <SectionHeading
        eyebrow="सदस्यता"
        title={<span id="plans-heading">योजनाएँ व सदस्यता</span>}
        description="विद्यार्थियों, जिज्ञासुओं व पेशेवर ज्योतिषाचार्यों के लिए Razorpay व Zoho Payments समर्थित पारदर्शी योजनाएँ।"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {uniquePlans === null
          ? [0, 1, 2, 3].map((index) => (
              <Card key={index} className="space-y-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-10 w-full" />
              </Card>
            ))
          : uniquePlans.map((plan) => {
              const featured = plan.name === 'pro' || plan.name === 'acharya';
              return (
                <Card
                  key={plan.name}
                  className={cn(
                    'flex flex-col space-y-3 text-center',
                    featured && 'border-accent/50 glow-amber-sm'
                  )}
                >
                  <div className="flex items-center justify-center gap-2">
                    <h3 className="text-lg font-bold capitalize text-foreground">{plan.name}</h3>
                    {plan.name === 'acharya' ? (
                      <Badge tone="accent">लोकप्रिय</Badge>
                    ) : null}
                  </div>
                  <p className="text-2xl font-extrabold text-accent">
                    {Number(plan.price_inr) < 0
                      ? 'कस्टम'
                      : Number(plan.price_inr) === 0
                        ? 'निःशुल्क'
                        : `₹${plan.price_inr}/माह`}
                  </p>
                  <div className="space-y-1 text-xs text-muted">
                    <p>
                      डैशबोर्ड गणनाएँ:{' '}
                      <strong className="text-slate-300">
                        {plan.dashboard_limit.toLocaleString('hi-IN')}
                      </strong>
                      /माह
                    </p>
                    <p>
                      API कॉल्स:{' '}
                      <strong className="text-slate-300">
                        {plan.api_limit.toLocaleString('hi-IN')}
                      </strong>
                      /माह
                    </p>
                  </div>
                  <Link
                    href={plan.name === 'free' ? '/register' : '/pricing'}
                    className={cn(
                      'mt-auto',
                      buttonVariants({ variant: featured ? 'primary' : 'secondary', size: 'sm' })
                    )}
                  >
                    {plan.name === 'free' ? 'निःशुल्क जुड़ें' : 'सदस्यता चुनें →'}
                  </Link>
                </Card>
              );
            })}
      </div>
    </section>
  );
}
