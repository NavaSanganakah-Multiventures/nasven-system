'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  ASTROLOGY_TOOLS_CATALOG,
  TOOL_CATEGORY_TABS,
  type ToolCategory,
} from '@/lib/tools-catalog';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Tabs } from '@/components/ui/Tabs';

export default function ToolShowcase() {
  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategory>('all');

  const filteredTools =
    activeCategory === 'all'
      ? ASTROLOGY_TOOLS_CATALOG
      : ASTROLOGY_TOOLS_CATALOG.filter((tool) => tool.category === activeCategory);

  return (
    <section id="tools" aria-labelledby="tools-heading" className="space-y-6">
      <SectionHeading
        eyebrow="उपकरण संग्रह"
        title={<span id="tools-heading">सम्पूर्ण वैदिक उपकरण संग्रह</span>}
        description="21 से अधिक शास्त्रीय उपकरण — जन्मपत्रिका, दशा, वर्षफल, गोचर, पंचांग, चौघड़िया व विवाह मिलान।"
      />

      <Tabs
        items={TOOL_CATEGORY_TABS}
        value={activeCategory}
        onChange={(id) => setActiveCategory(id as 'all' | ToolCategory)}
        ariaLabel="उपकरण श्रेणियाँ"
        className="justify-center"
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
                  गणना करें <ArrowRight className="h-3 w-3" aria-hidden="true" />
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
    </section>
  );
}
