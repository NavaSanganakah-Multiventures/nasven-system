import type { Metadata } from 'next';
import ToolSeoLayout from '@/components/ToolSeoLayout';
import { buildToolMetadata } from '@/lib/tools-seo';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return buildToolMetadata('transit');
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ToolSeoLayout slug="transit">{children}</ToolSeoLayout>;
}
