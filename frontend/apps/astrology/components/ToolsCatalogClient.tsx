'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ToolShell from '@/components/ToolShell';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Tabs } from '@/components/ui/Tabs';
import {
  ASTROLOGY_TOOLS_CATALOG,
  TOOL_CATEGORY_TABS,
  type ToolCategory,
} from '@/lib/tools-catalog';

export default function ToolsCatalogClient() {
  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategory>('all');

  const filteredTools =
    activeCategory === 'all'
      ? ASTROLOGY_TOOLS_CATALOG
      : ASTROLOGY_TOOLS_CATALOG.filter((tool) => tool.category === activeCategory);

  return (
    <ToolShell
      title="सम्पूर्ण वैदिक गणना उपकरण"
      subtitle="21 से अधिक शास्त्रीय उपकरण — प्रत्येक उपकरण इन-हाउस दृक्-गणित खगोलीय इंजन से संचालित है।"
    >
      <div className="space-y-6">
        <SectionHeading
          align="left"
          eyebrow="श्रेणी अनुसार"
          title="अपना उपकरण चुनें"
          description="कुंडली और वर्ग चक्र से लेकर पंचांग, दशा, गोचर और मिलान तक — सब एक ही सटीक इंजन से।"
        />

        <Tabs
          items={TOOL_CATEGORY_TABS}
          value={activeCategory}
          onChange={(id) => setActiveCategory(id as 'all' | ToolCategory)}
          ariaLabel="उपकरण श्रेणियाँ"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="card-vedic group flex flex-col justify-between p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/20 bg-accent/10 text-accent transition group-hover:scale-105 group-hover:bg-accent/15">
                    <tool.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex items-center gap-0.5 text-[10px] font-medium text-accent">
                    उपयोग करें <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-foreground transition group-hover:text-accent sm:text-base">
                  {tool.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{tool.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </ToolShell>
  );
}
