import type { Metadata } from 'next';
import ToolSeoLayout from '@/components/ToolSeoLayout';
import { buildToolMetadata } from '@/lib/tools-seo';

export const metadata: Metadata = buildToolMetadata('numerology');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ToolSeoLayout slug="numerology">{children}</ToolSeoLayout>;
}
