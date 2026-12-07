'use client';

// Registration (with email verification) lives on the account app
// (account.nasven.com); this route only forwards here so existing
// /register links keep working. See components/AccountAuthRedirect.tsx.

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function RegisterPage() {
  return <AccountAuthRedirect path="/register" withReturnTo />;
}
