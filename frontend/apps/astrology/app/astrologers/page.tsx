import { redirect } from 'next/navigation';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ज्योतिषी खोजें — NASVEN Consult',
  robots: { index: true, follow: true },
};

// Astrologer discovery lives on NASVEN Consult.
export default function AstrologersRedirect() {
  redirect('https://consult.astro.nasven.com');
}
