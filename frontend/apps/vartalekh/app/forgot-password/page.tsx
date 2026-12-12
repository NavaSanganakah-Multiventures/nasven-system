'use client';

// Password recovery lives on the account app (account.nasven.com).

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function ForgotPasswordPage() {
  return <AccountAuthRedirect path="/forgot-password" withReturnTo={false} />;
}
