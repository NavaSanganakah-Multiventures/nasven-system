import React from 'react';
import { buildToolJsonLd } from '@/lib/tools-seo';

export default function ToolSeoLayout({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const jsonLd = buildToolJsonLd(slug);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {children}
    </>
  );
}
