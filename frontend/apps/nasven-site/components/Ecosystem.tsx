'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  BookOpen, 
  Cloud, 
  MessageSquare, 
  Cpu, 
  Sparkles, 
  ArrowUpRight, 
  CheckCircle2, 
  Layers, 
  Zap, 
  ShieldCheck,
  Server,
  Activity,
  Code2
} from 'lucide-react';
import { ECOSYSTEM_PROJECTS } from './ecosystemData';
import { EcosystemProject } from './types';
import { ClaimLabel } from './ClaimLabel';

interface EcosystemProps {
  onSelectProject: (project: EcosystemProject) => void;
}

export function Ecosystem({ onSelectProject }: EcosystemProps) {
  const [filter, setFilter] = useState<'all' | 'education' | 'cloud' | 'social' | 'ai'>('all');

  const filteredProjects = filter === 'all' 
    ? ECOSYSTEM_PROJECTS 
    : ECOSYSTEM_PROJECTS.filter(p => p.category === filter);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'education':
        return <BookOpen className="w-5 h-5 text-emerald-400" />;
      case 'cloud':
        return <Cloud className="w-5 h-5 text-cyan-400" />;
      case 'social':
        return <MessageSquare className="w-5 h-5 text-indigo-400" />;
      case 'ai':
        return <Cpu className="w-5 h-5 text-purple-400" />;
      default:
        return <Layers className="w-5 h-5 text-cyan-400" />;
    }
  };

  return (
    <section 
      id="ecosystem" 
      className="py-24 sm:py-32 relative border-t border-slate-800/80 bg-[#070b14]"
    >
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[500px] h-[500px] bg-cyan-500/5 blur-[140px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 right-1/4 w-[450px] h-[450px] bg-purple-500/5 blur-[140px] pointer-events-none rounded-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>The Central Hub Grid</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
            Our Unified{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400">
              Ecosystem
            </span>
          </h2>

          <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed font-normal">
            Four specialized, interconnected pillars powering our next-generation software landscape.
            From linguistic computing to real-time distributed edge runtimes.
          </p>

          {/* Interactive Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {[
              { id: 'all', label: 'All Pillars' },
              { id: 'education', label: 'Education & Sanskrit' },
              { id: 'cloud', label: 'Cloud & Serverless' },
              { id: 'social', label: 'Real-time Social' },
              { id: 'ai', label: 'AI & Automation' }
            ].map((tab) => (
              <button
                key={tab.id}
                id={`filter-${tab.id}`}
                type="button"
                onClick={() => setFilter(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  filter === tab.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 shadow-md shadow-cyan-500/20'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Feature Cards Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {filteredProjects.map((project, idx) => (
            <motion.div
              key={project.id}
              id={`ecosystem-card-${project.id}`}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              whileHover={{ y: -4 }}
              className="group relative rounded-2xl bg-gradient-to-b from-slate-900/80 to-[#0a101f]/90 border border-slate-800/80 hover:border-cyan-500/50 p-6 sm:p-8 transition-all duration-300 shadow-xl hover:shadow-2xl hover:shadow-cyan-950/30 flex flex-col justify-between"
            >
              {/* Top ambient hover glow */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/0 group-hover:bg-cyan-500/10 blur-2xl rounded-full transition-all duration-500 pointer-events-none" />

              <div>
                {/* Header Row: Category Icon & Tag */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 group-hover:border-cyan-500/30 transition-colors">
                      {getCategoryIcon(project.category)}
                    </div>
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        Pillar 0{idx + 1}
                      </span>
                      <div className="text-xs font-medium text-slate-300">
                        {project.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ClaimLabel status={project.claimStatus} />
                    <span className={`text-[11px] font-mono px-2.5 py-1 rounded-full border ${project.badgeColor}`}>
                      {project.tag}
                    </span>
                  </div>
                </div>

                {/* Card Title */}
                <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-cyan-200 transition-colors">
                  {project.title}
                </h3>

                {/* Description */}
                <p className="mt-3 text-sm text-slate-300 leading-relaxed font-normal">
                  {project.description}
                </p>

                {/* Feature Bullet Points */}
                <div className="mt-6 space-y-2.5">
                  {project.features.slice(0, 3).map((feat, fIdx) => (
                    <div key={fIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Specs & Action CTA */}
              <div className="mt-8 pt-6 border-t border-slate-800/80">
                {/* Tech Chips */}
                <div className="flex flex-wrap gap-1.5 mb-5">
                  {project.techStack.map((tech) => (
                    <span 
                      key={tech}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-950/80 border border-slate-800 text-slate-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-mono uppercase text-slate-400">Core Benchmark</span>
                    <span className="text-xs font-semibold text-cyan-300">{project.metrics}</span>
                  </div>

                  <button
                    id={`inspect-project-${project.id}-btn`}
                    type="button"
                    onClick={() => onSelectProject(project)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-cyan-500/20 text-slate-200 hover:text-cyan-200 text-xs font-medium border border-slate-700/80 hover:border-cyan-500/40 transition-all cursor-pointer group/btn"
                  >
                    <span>Architecture Specs</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-cyan-400 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
                  </button>
                </div>
              </div>

            </motion.div>
          ))}
        </div>

        {/* Global Edge Fabric Notice */}
        <div className="mt-12 p-6 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-center flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-left">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Universal SSO & Data Mesh Connectivity</div>
              <div className="text-xs text-slate-400">All four platforms authenticate seamlessly through Nasven Central Identity SSO.</div>
            </div>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Unit of: <span className="whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
          </div>
        </div>

      </div>
    </section>
  );
}
