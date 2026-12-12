'use client';

// Registration lives on the account app (account.nasven.com); this route only
// forwards there with return_to pointing at the OIDC authorize transaction.

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function RegisterPage() {
  return <AccountAuthRedirect path="/register" withReturnTo />;
}
