'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * NASVEN Jyotish Frontend — All Tools Catalog with Responsive Filtering
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ToolShell from '@/components/ToolShell';
import { ASTROLOGY_TOOLS_CATALOG, TOOL_CATEGORY_TABS, type ToolCategory } from '@/lib/tools-catalog';

export default function ToolsCatalogClient() {
  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategory>('all');

  const filteredTools =
    activeCategory === 'all'
      ? ASTROLOGY_TOOLS_CATALOG
      : ASTROLOGY_TOOLS_CATALOG.filter((t) => t.category === activeCategory);

  return (
    <ToolShell
      title="सम्पूर्ण वैदिक गणना उपकरण"
      subtitle="21 से अधिक शास्त्रीय उपकरण — प्रत्येक उपकरण इन-हाउस दृक्-गणित खगोलीय इंजन से संचालित है।"
    >
      {/* Category Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {TOOL_CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveCategory(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeCategory === tab.id
                ? 'bg-amber-500 text-black shadow-md'
                : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredTools.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="card-vedic p-4 sm:p-5 group flex flex-col justify-between"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:scale-110 group-hover:bg-amber-500/20 transition">
                  <t.icon className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-medium text-amber-400/80 group-hover:text-amber-300 flex items-center gap-0.5">
                  उपयोग करें <ArrowRight className="h-3 w-3" />
                </span>
              </div>
              <h3 className="font-semibold text-white text-sm sm:text-base group-hover:text-amber-300 transition">
                {t.title}
              </h3>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">{t.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </ToolShell>
  );
}
