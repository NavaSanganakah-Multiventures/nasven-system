import type { Metadata } from 'next';
import ToolSeoLayout from '@/components/ToolSeoLayout';
import { buildToolMetadata } from '@/lib/tools-seo';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return buildToolMetadata('weather');
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ToolSeoLayout slug="weather">{children}</ToolSeoLayout>;
}
