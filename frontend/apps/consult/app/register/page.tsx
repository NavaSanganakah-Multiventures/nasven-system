import AuthHandoff from '@/components/AuthHandoff';

// Registration (with email verification) lives on account.nasven.com; the
// account app hands the session back through the OIDC authorize transaction.
export default function RegisterPage() {
  return <AuthHandoff path="/register" defaultNext="/portal" />;
}
