import type { Metadata } from 'next';
import { GstConnectView } from '@/components/gst/gst-connect-view';

export const metadata: Metadata = {
  title: 'Connect GST',
};

export default function GstConnectPage() {
  return <GstConnectView />;
}
