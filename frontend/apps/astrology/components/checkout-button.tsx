'use client';

// One button that knows how to buy either a one-time report or a recurring plan.
// The amount always comes from the server; this component never computes a price.

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  confirmReportPayment,
  createReportOrder,
  openRazorpayCheckout,
  startPlanSubscription,
} from '../lib/billing';
import { buildLoginUrl, getAccessToken, getRefreshToken } from '../lib/api-client';

type Kind = 'report' | 'plan';

interface Props {
  kind: Kind;
  code: string;
  label: string;
  customer?: { name?: string; email?: string; contact?: string };
  className?: string;
}

export function CheckoutButton({ kind, code, label, customer, className }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleClick() {
    setBusy(true);
    setMessage(null);

    try {
      // Buying needs an account: logged-out visitors go to the account-app
      // login (returning here afterwards) instead of a raw 401 from billing.
      if (!getAccessToken() && !getRefreshToken()) {
        window.location.replace(
          buildLoginUrl(window.location.pathname + window.location.search, 'login_required')
        );
        return;
      }

      if (kind === 'plan') {
        const subscription = await startPlanSubscription(code);
        if (!subscription.shortUrl) {
          throw new Error('Subscription link could not be created');
        }
        window.location.href = subscription.shortUrl;
        return;
      }

      const order = await createReportOrder(code);
      const payment = await openRazorpayCheckout(order, customer ?? {});
      const result = await confirmReportPayment(payment);
      setDone(true);
      setMessage(
        `Payment received. Order ${result.orderRef.slice(0, 8)} is recorded on this account.`
      );
      router.refresh();
    } catch (error) {
      const msg = (error as Error).message || 'Payment could not be completed';
      // Session died between the pre-check and the API call (billing throws
      // "… (HTTP 401)"): send the person to login, not to an error string.
      if (msg.includes('(HTTP 401)')) {
        window.location.replace(
          buildLoginUrl(window.location.pathname + window.location.search, 'session_expired')
        );
        return;
      }
      setMessage(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy || done}
        className={
          className ??
          'w-full rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60'
        }
      >
        {busy ? 'Please wait…' : done ? 'Paid' : label}
      </button>
      {message && (
        <p
          className={`text-xs ${done ? 'text-emerald-400' : 'text-red-400'}`}
          role={done ? 'status' : 'alert'}
        >
          {message}
        </p>
      )}
    </div>
  );
}
