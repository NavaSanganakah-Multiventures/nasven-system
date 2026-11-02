import type { Metadata } from 'next';
import { CreateInvoiceForm } from '@/components/invoices/create-invoice-form';

export const metadata: Metadata = {
  title: 'New invoice',
};

export default function NewInvoicePage() {
  return <CreateInvoiceForm />;
}
