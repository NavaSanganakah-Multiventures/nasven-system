import type { Metadata } from 'next';
import ToolSeoLayout from '@/components/ToolSeoLayout';
import { buildToolMetadata } from '@/lib/tools-seo';

export const metadata: Metadata = buildToolMetadata('report');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ToolSeoLayout slug="report">{children}</ToolSeoLayout>;
}
