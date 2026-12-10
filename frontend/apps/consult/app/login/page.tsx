import AuthHandoff from '@/components/AuthHandoff';

// Sign-in lives on the central NASVEN account app (account.nasven.com) and
// returns through the OIDC callback with .nasven.com SSO cookies.
export default function LoginPage() {
  return <AuthHandoff path="/login" defaultNext="/portal" />;
}
