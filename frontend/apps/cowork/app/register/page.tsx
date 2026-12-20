'use client';

// New accounts live on the account app (account.nasven.com); this route
// forwards there with the OIDC authorize transaction as return_to so the
// person lands back in cowork signed in.

import AccountAuthRedirect from '@/components/AccountAuthRedirect';

export default function RegisterPage() {
  return <AccountAuthRedirect path="/register" withReturnTo />;
}
