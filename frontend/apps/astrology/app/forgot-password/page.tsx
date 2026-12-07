'use client';

// Password recovery lives on the account app (account.nasven.com); this
// route only forwards here so existing /forgot-password links keep working.
// See components/AccountAuthRedirect.tsx.

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function ForgotPasswordPage() {
  return <AccountAuthRedirect path="/forgot-password" withReturnTo={false} />;
}
