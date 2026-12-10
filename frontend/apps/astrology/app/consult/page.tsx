import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ज्योतिषी परामर्श — NASVEN Consult',
  robots: { index: true, follow: true },
};

// The full astrologer-consultation experience (discovery, profiles, booking,
// tracking) lives on NASVEN Consult - this route redirects there.
export default function ConsultRedirect() {
  redirect('https://consult.astro.nasven.com');
}
