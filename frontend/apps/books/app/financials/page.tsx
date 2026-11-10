import type { Metadata } from 'next';
import { FinancialsView } from '@/components/financials/financials-view';

export const metadata: Metadata = {
  title: 'Financial statements',
};

export default function FinancialsPage() {
  return <FinancialsView />;
}
