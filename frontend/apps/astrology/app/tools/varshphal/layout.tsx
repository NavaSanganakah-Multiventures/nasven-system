import type { Metadata } from 'next';
import ToolSeoLayout from '@/components/ToolSeoLayout';
import { buildToolMetadata } from '@/lib/tools-seo';

export const metadata: Metadata = buildToolMetadata('varshphal');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ToolSeoLayout slug="varshphal">{children}</ToolSeoLayout>;
}
