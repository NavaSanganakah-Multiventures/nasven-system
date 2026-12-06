'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { Ecosystem } from '@/components/Ecosystem';
import { IdentitySection } from '@/components/IdentitySection';
import { ArchitectureSection } from '@/components/ArchitectureSection';
import { ContactSection } from '@/components/ContactSection';
import { Footer } from '@/components/Footer';
import { VisionModal } from '@/components/VisionModal';
import { ProjectDetailModal } from '@/components/ProjectDetailModal';
import { LegalModal } from '@/components/LegalModal';
import { EcosystemProject } from '@/components/types';

/**
 * Sign-in on the marketing site is a hand-off, not a second identity system.
 *
 * This site used to run its own email-OTP flow against `/api/v1/public/auth/otp`
 * and label the result "universal SSO". That endpoint only proves the email
 * address and writes a token nothing else reads, so the visitor was never
 * signed in anywhere. The one place that can create a real NASVEN session is
 * the account app, so the button now goes there with a return path.
 */
const ACCOUNT_URL =
  process.env.NEXT_PUBLIC_ACCOUNT_URL || 'https://account.nasven.com';

function goToLogin() {
  if (typeof window === 'undefined') return;
  const returnTo = `${window.location.origin}${window.location.pathname}`;
  window.location.assign(
    `${ACCOUNT_URL}/login?return_to=${encodeURIComponent(returnTo)}`,
  );
}

export default function NasvenHomePage() {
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
        onOpenSSO={goToLogin}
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
        onOpenSSO={goToLogin}
        onOpenVision={() => setIsVisionOpen(true)}
        onOpenLegal={(type) => setLegalModalType(type)}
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

      <LegalModal 
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
      />
    </div>
  );
}
