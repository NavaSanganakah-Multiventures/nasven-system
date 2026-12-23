'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { Ecosystem } from '@/components/Ecosystem';
import { IdentitySection } from '@/components/IdentitySection';
import { ArchitectureSection } from '@/components/ArchitectureSection';
import { HybridArchitecture } from '@/components/HybridArchitecture';
import { ContactSection } from '@/components/ContactSection';
import { AboutFounder } from '@/components/AboutFounder';
import { PricingSection } from '@/components/PricingSection';
import { Footer } from '@/components/Footer';
import { VisionModal } from '@/components/VisionModal';
import { ProjectDetailModal } from '@/components/ProjectDetailModal';
import { EcosystemProject } from '@/components/types';
import { startSiteOidcLogin } from '@/lib/oidc';

function goToLogin() {
  void startSiteOidcLogin();
}

export default function NasvenHomePage() {
  const [isVisionOpen, setIsVisionOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<EcosystemProject | null>(null);

  const handleScrollToEcosystem = () => {
    const el = document.getElementById('ecosystem');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      <a className="ns-skip-link" href="#main-content">मुख्य सामग्री पर जाएँ</a>
      {/* Sticky Navigation */}
      <Navbar 
        onOpenSSO={goToLogin}
        onOpenVision={() => setIsVisionOpen(true)}
      />

      {/* Main Content Sections */}
      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Hero Section */}
        <Hero onExploreEcosystem={handleScrollToEcosystem} />

        {/* Our Ecosystem: Central Hub Grid (Educational, Cloud, Social, AI) */}
        <Ecosystem 
          onSelectProject={(project) => setSelectedProject(project)}
        />

        {/* About the company & founder */}
        <AboutFounder />

        {/* Identity & Legal Section (Backed by Vision. Grounded in Roots.) */}
        <IdentitySection />

        {/* Enterprise Architecture Deep Dive */}
        <ArchitectureSection />

        {/* How our AI works — deterministic core, LLM rendering */}
        <HybridArchitecture />

        {/* Engagements & Pricing */}
        <PricingSection />

        {/* Enterprise Inquiries & Contact */}
        <ContactSection />
      </main>

      {/* Global Footer */}
      <Footer 
        onOpenSSO={goToLogin}
        onOpenVision={() => setIsVisionOpen(true)}
      />

      {/* Interactive Modals */}
      <VisionModal 
        isOpen={isVisionOpen}
        onClose={() => setIsVisionOpen(false)}
      />

      <ProjectDetailModal 
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onOpenSSO={goToLogin}
      />

    </div>
  );
}
