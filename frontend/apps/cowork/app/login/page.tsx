'use client';

// Login lives on the account app (account.nasven.com); this route only
// forwards here so existing /login links keep working. See
// components/AccountAuthRedirect.tsx.

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function LoginPage() {
  return <AccountAuthRedirect path="/login" withReturnTo />;
}
