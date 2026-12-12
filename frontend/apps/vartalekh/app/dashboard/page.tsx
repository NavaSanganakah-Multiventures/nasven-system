import { redirect } from 'next/navigation';

// Dashboard entry: sub-pages gate on the central session client-side
// (AuthProvider pattern from the astrology app, no middleware). Logged-out
// visitors land on /dashboard/overview first, which sends them to /login
// with that page as the return path.
export default function DashboardRedirect() {
  redirect('/dashboard/overview');
}
