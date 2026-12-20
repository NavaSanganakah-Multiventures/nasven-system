'use client';

import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  X, 
  CheckCircle2, 
  Layers, 
  Terminal, 
  Cpu, 
  Server, 
  Zap, 
  ShieldCheck, 
  ArrowUpRight 
} from 'lucide-react';
import { EcosystemProject } from './types';
import { ClaimLabel } from './ClaimLabel';

interface ProjectDetailModalProps {
  project: EcosystemProject | null;
  onClose: () => void;
  onOpenSSO: () => void;
}

export function ProjectDetailModal({ project, onClose, onOpenSSO }: ProjectDetailModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={project.title} className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-background/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl rounded-2xl bg-gradient-to-b from-surface to-background border border-line-strong p-6 sm:p-8 shadow-2xl text-foreground max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${project.badgeColor}`}>
                {project.tag}
              </span>
              <ClaimLabel status={project.claimStatus} />
              <span className="text-xs text-muted font-mono">Pillar Architecture Spec</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-foreground">{project.title}</h3>
            <p className="text-xs text-cyan-300 font-medium">{project.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-line transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Long Description */}
        <div className="py-6 space-y-6">
          <p className="text-sm sm:text-base text-text-soft leading-relaxed font-normal">
            {project.longDescription}
          </p>

          {/* Technical Specifications Grid */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider text-muted mb-3">
              Capabilities &amp; Benchmarks — labelled LIVE / BETA / ROADMAP
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {project.specs.map((spec, i) => (
                <div key={i} className="p-3 rounded-xl bg-background/80 border border-line">
                  <div className="text-[11px] font-mono text-muted">{spec.label}</div>
                  <div className="text-sm font-bold text-cyan-300 mt-1">{spec.value}</div>
                  {spec.status && <ClaimLabel status={spec.status} className="mt-2" />}
                </div>
              ))}
            </div>
          </div>

          {/* Key Capabilities */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider text-muted mb-3">
              Key Capabilities &amp; Engine Subroutines
            </h4>
            <div className="space-y-2.5">
              {project.features.map((feature, i) => (
                <div key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-background/50 border border-line">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm text-text-soft">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Stack Chips */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider text-muted mb-2">
              Primary Technologies
            </h4>
            <div className="flex flex-wrap gap-2">
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-cyan-950/40 text-cyan-300 border border-cyan-500/30"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Corporate Attribution */}
          <div className="p-3.5 rounded-xl bg-background border border-line flex items-center justify-between text-xs text-muted">
            <span>Corporate Operator</span>
            <span className="sm:whitespace-nowrap font-semibold text-cyan-300">
              NavaSanganakah Multiventures (OPC) Private Limited
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-line hover:bg-line-strong text-xs font-medium text-text-soft transition-colors"
          >
            Close Overview
          </button>

          {project.url && (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/20"
            >
              <span>Visit {project.title}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSSO();
            }}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/20"
          >
            <span>Continue with NASVEN Account</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
