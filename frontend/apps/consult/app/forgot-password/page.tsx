import AuthHandoff from '@/components/AuthHandoff';

// Password recovery lives on account.nasven.com.
export default function ForgotPasswordPage() {
  return <AuthHandoff path="/forgot-password" />;
}
