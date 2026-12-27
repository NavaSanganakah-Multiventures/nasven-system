/** Payment-provider exception text may contain private request or gateway data. */
export function publicBillingFailure(error: unknown): {
  status: 400 | 503;
  message: string;
} {
  if (error instanceof Error && error.message === 'Razorpay is not configured') {
    return { status: 503, message: 'Razorpay is not configured' };
  }
  return { status: 400, message: 'Billing request could not be completed.' };
}
