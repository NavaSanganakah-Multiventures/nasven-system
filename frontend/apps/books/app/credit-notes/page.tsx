import type { Metadata } from 'next';
import { CreditNotesView } from '@/components/credit-notes/credit-notes-view';

export const metadata: Metadata = {
  title: 'Credit notes',
};

export default function CreditNotesPage() {
  return <CreditNotesView />;
}
