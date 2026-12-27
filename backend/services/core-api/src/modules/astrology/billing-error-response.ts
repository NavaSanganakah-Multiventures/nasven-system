/** Payment-provider exception text may contain private request or gateway data. */
export function publicBillingFailure(error: unknown, gateway: 'Razorpay' | 'Zoho Payments' = 'Razorpay'): {
  status: 400 | 503;
  message: string;
} {
  const unavailableMessage = `${gateway} is not configured`;
  if (error instanceof Error && error.message === unavailableMessage) {
    return { status: 503, message: unavailableMessage };
  }
  return { status: 400, message: 'Billing request could not be completed.' };
}
