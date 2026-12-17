'use client';

// Dual-gateway checkout button (Razorpay + Zoho Payments) for both
// recurring astrology plans and one-time report purchases — always in-app.

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  confirmReportPayment,
  confirmSubscriptionPayment,
  confirmZohoPayment,
  createReportOrder,
  createZohoReportOrder,
  openRazorpayCheckout,
  openRazorpaySubscriptionCheckout,
  startPlanSubscription,
  startZohoPlanSubscription,
  type GatewayAvailability,
} from '../lib/billing';
import { openZohoCheckoutWidget } from '../lib/zoho-billing';
import { buildLoginUrl, getAccessToken, refreshAuthSession, wasNoCookieLatched, wasRefreshRejected } from '../lib/api-client';
import { useAuth } from './AuthProvider';

type Kind = 'report' | 'plan';
type GatewayChoice = 'razorpay' | 'zoho';

interface Props {
  kind: Kind;
  code: string;
  label: string;
  gateways?: GatewayAvailability;
  razorpaySynced?: boolean;
  customer?: { name?: string; email?: string; contact?: string };
  className?: string;
}

export function CheckoutButton({
  kind,
  code,
  label,
  gateways,
  razorpaySynced = true,
  customer,
  className,
}: Props) {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const canRazorpay = Boolean(gateways?.razorpay && (kind === 'report' || razorpaySynced));
  const canZoho = Boolean(gateways?.zoho);
  const bothReady = canRazorpay && canZoho;
  const anyReady = canRazorpay || canZoho;

  const defaultChoice: GatewayChoice = useMemo(() => {
    if (canRazorpay) return 'razorpay';
    if (canZoho) return 'zoho';
    return 'razorpay';
  }, [canRazorpay, canZoho]);

  const [selectedGateway, setSelectedGateway] = useState<GatewayChoice | null>(null);
  const activeGateway: GatewayChoice =
    selectedGateway === 'razorpay' && canRazorpay
      ? 'razorpay'
      : selectedGateway === 'zoho' && canZoho
        ? 'zoho'
        : defaultChoice;

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const prefill = {
    name: customer?.name || user?.name || undefined,
    email: customer?.email || user?.email || undefined,
    contact: customer?.contact || undefined,
  };

  async function handleRazorpayFlow() {
    if (kind === 'plan') {
      const subscription = await startPlanSubscription(code);
      try {
        const payment = await openRazorpaySubscriptionCheckout(subscription, prefill);
        await confirmSubscriptionPayment(payment);
      } catch (err) {
        const errMsg = (err as Error).message || '';
        if (errMsg.includes('लोड नहीं') && subscription.shortUrl) {
          window.location.href = subscription.shortUrl;
          return;
        }
        throw err;
      }
      await refreshUser();
      setDone(true);
      setMessage('सदस्यता सक्रिय हो गई है। आपका नया प्लान तुरंत लागू हो चुका है।');
      router.refresh();
      return;
    }

    const order = await createReportOrder(code);
    const payment = await openRazorpayCheckout(order, prefill);
    const result = await confirmReportPayment(payment);
    setDone(true);
    setMessage(`भुगतान सफल। ऑर्डर ${result.orderRef.slice(0, 8)} खाते में दर्ज हो गया है।`);
    router.refresh();
  }

  async function handleZohoFlow() {
    const session =
      kind === 'plan' ? await startZohoPlanSubscription(code) : await createZohoReportOrder(code);
    const callback = await openZohoCheckoutWidget(session, prefill);
    const verified = await confirmZohoPayment(callback);
    if (verified.planActivated) {
      await refreshUser();
    }
    setDone(true);
    setMessage(
      kind === 'plan'
        ? 'Zoho Payments द्वारा सदस्यता सक्रिय हो गई है।'
        : 'Zoho Payments द्वारा रिपोर्ट भुगतान सफल रहा।'
    );
    router.refresh();
  }

  async function handleClick() {
    setBusy(true);
    setMessage(null);

    try {
      if (!getAccessToken()) {
        // Cookie-only session (SSO): mint an access token before giving up.
        // Only a definitive rejection means "log in again" — a transient
        // failure must not bounce a paying user to the login page. Guests
        // (no signed-in user at all) still redirect: the latched no-cookie
        // outcome is not a rejection, but there is no session to retry with.
        const fresh = await refreshAuthSession();
        if (!fresh) {
          if (wasRefreshRejected() || wasNoCookieLatched() || !user) {
            window.location.replace(
              buildLoginUrl(window.location.pathname + window.location.search, 'login_required')
            );
          } else {
            setMessage('नेटवर्क समस्या के कारण सत्र सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।');
          }
          return;
        }
      }

      if (!anyReady) {
        throw new Error('पेमेंट गेटवे (Razorpay / Zoho Payments) कुंजियाँ अभी सर्वर पर सक्रिय नहीं हैं।');
      }

      if (activeGateway === 'zoho') {
        await handleZohoFlow();
      } else {
        await handleRazorpayFlow();
      }
    } catch (error) {
      const msg = (error as Error).message || 'भुगतान पूरा नहीं हो सका';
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
    <div className="space-y-2.5">
      {(bothReady || canRazorpay || canZoho) && !done && (
        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-1">
          <button
            type="button"
            disabled={!canRazorpay || busy}
            onClick={() => setSelectedGateway('razorpay')}
            className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
              activeGateway === 'razorpay' && canRazorpay
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Razorpay
          </button>
          <button
            type="button"
            disabled={!canZoho || busy}
            onClick={() => setSelectedGateway('zoho')}
            className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
              activeGateway === 'zoho' && canZoho
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Zoho Payments
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={handleClick}
        disabled={busy || done || !anyReady}
        className={
          className ??
          'w-full rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-accent-contrast transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer'
        }
      >
        {busy ? 'प्रक्रिया जारी है…' : done ? 'भुगतान सफल ✓' : anyReady ? label : 'गेटवे कॉन्फ़िगरेशन शेष'}
      </button>

      {message && (
        <p
          className={`text-xs ${done ? 'text-emerald-400' : 'text-red-400'}`}
          role={done ? 'status' : 'alert'}
        >
          {message}{' '}
          {done && kind === 'plan' ? (
            <Link href="/dashboard" className="underline font-semibold text-amber-300">
              डैशबोर्ड देखें →
            </Link>
          ) : null}
        </p>
      )}
    </div>
  );
}
