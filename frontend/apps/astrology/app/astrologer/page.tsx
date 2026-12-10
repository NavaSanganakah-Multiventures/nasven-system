import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ज्योतिषी पोर्टल — NASVEN Consult',
  robots: { index: false, follow: false },
};

// The astrologer self-service portal (profile, services, slots, appointments)
// lives on NASVEN Consult.
export default function AstrologerPortalRedirect() {
  redirect('https://consult.astro.nasven.com/portal');
}
