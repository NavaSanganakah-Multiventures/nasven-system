'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { Ecosystem } from '@/components/Ecosystem';
import { IdentitySection } from '@/components/IdentitySection';
import { ArchitectureSection } from '@/components/ArchitectureSection';
import { ContactSection } from '@/components/ContactSection';
import { Footer } from '@/components/Footer';
import { SSOModal } from '@/components/SSOModal';
import { VisionModal } from '@/components/VisionModal';
import { ProjectDetailModal } from '@/components/ProjectDetailModal';
import { LegalModal } from '@/components/LegalModal';
import { EcosystemProject } from '@/components/types';

export default function NasvenHomePage() {
  const [isSSOOpen, setIsSSOOpen] = useState(false);
  const [isVisionOpen, setIsVisionOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<EcosystemProject | null>(null);
  const [legalModalType, setLegalModalType] = useState<string | null>(null);

  const handleScrollToEcosystem = () => {
    const el = document.getElementById('ecosystem');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Sticky Navigation */}
      <Navbar 
        onOpenSSO={() => setIsSSOOpen(true)}
        onOpenVision={() => setIsVisionOpen(true)}
      />

      {/* Main Content Sections */}
      <main className="flex-1">
        {/* Hero Section */}
        <Hero 
          onOpenVision={() => setIsVisionOpen(true)}
          onExploreEcosystem={handleScrollToEcosystem}
        />

        {/* Our Ecosystem: Central Hub Grid (Educational, Cloud, Social, AI) */}
        <Ecosystem 
          onSelectProject={(project) => setSelectedProject(project)}
        />

        {/* Identity & Legal Section (Backed by Vision. Grounded in Roots.) */}
        <IdentitySection />

        {/* Enterprise Architecture Deep Dive */}
        <ArchitectureSection />

        {/* Enterprise Inquiries & Contact */}
        <ContactSection />
      </main>

      {/* Global Footer */}
      <Footer 
        onOpenSSO={() => setIsSSOOpen(true)}
        onOpenVision={() => setIsVisionOpen(true)}
        onOpenLegal={(type) => setLegalModalType(type)}
      />

      {/* Interactive Modals */}
      <SSOModal 
        isOpen={isSSOOpen}
        onClose={() => setIsSSOOpen(false)}
      />

      <VisionModal 
        isOpen={isVisionOpen}
        onClose={() => setIsVisionOpen(false)}
      />

      <ProjectDetailModal 
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onOpenSSO={() => setIsSSOOpen(true)}
      />

      <LegalModal 
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
      />
    </div>
  );
}
