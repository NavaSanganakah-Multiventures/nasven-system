'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Primary Landing View
 */

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { DailyPanchangWidget } from '@/components/DailyPanchangWidget';
import { AgnihotraVidhi } from '@/components/AgnihotraVidhi';
import { YagyaServices } from '@/components/YagyaServices';
import { AshramDarshan } from '@/components/AshramDarshan';
import { AshramSchedule } from '@/components/AshramSchedule';
import { AshramProjects } from '@/components/AshramProjects';
import { YajmanTestimonials } from '@/components/YajmanTestimonials';
import { YagyaFaq } from '@/components/YagyaFaq';
import { VedicShikshaSection } from '@/components/VedicShikshaSection';
import { Footer } from '@/components/Footer';
import { MobileQuickBar } from '@/components/MobileQuickBar';
import { YagyaBookingModal } from '@/components/YagyaBookingModal';

export default function Home() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedYagyaId, setSelectedYagyaId] = useState('agnihotra');

  const handleOpenBooking = (yagyaId?: string) => {
    setSelectedYagyaId(yagyaId || 'agnihotra');
    setBookingOpen(true);
  };

  const handleScrollToShiksha = () => {
    const el = document.getElementById('shiksha');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-amber-500 selection:text-accent-contrast pb-16 md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-amber-500 focus:text-accent-contrast focus:text-sm focus:font-bold"
      >
        मुख्य सामग्री पर जाएँ
      </a>

      {/* 1. Header Navigation */}
      <Navbar
        onOpenBooking={() => handleOpenBooking()}
        onOpenShiksha={handleScrollToShiksha}
      />

      {/* 2. Main Body Content */}
      <main id="main-content" className="flex-grow">
        {/* Divine Hero */}
        <HeroSection onOpenBooking={() => handleOpenBooking()} />

        {/* Live Astronomical Daily Panchang & Havan Muhurat */}
        <DailyPanchangWidget />

        {/* Daily Agnihotra Step-by-Step Vidhi & Vedic Mantras */}
        <AgnihotraVidhi />

        {/* Vedic Yagyas & Anushthans Catalog */}
        <YagyaServices onSelectYagya={(id) => handleOpenBooking(id)} />

        {/* Sacred Ashram Pilgrimage Grounds & Darshan */}
        <AshramDarshan />

        {/* Vedic Daily Schedule (Brahmamuhurta to Shayan) */}
        <AshramSchedule />

        {/* Flagship Ashram Educational & Cultural Projects */}
        <AshramProjects onOpenShiksha={handleScrollToShiksha} />

        {/* Devotee Testimonials & Faith Experiences */}
        <YajmanTestimonials />

        {/* Vedic FAQs & Scientific Shastriya Samadhan */}
        <YagyaFaq />

        {/* Digital Vedic Samskara & IKS Knowledge Modules (OPC NIC 62011) */}
        <VedicShikshaSection onOpenBooking={() => handleOpenBooking()} />
      </main>

      {/* 3. Divine Footer */}
      <Footer />

      {/* 4. Mobile Sticky Quick Action Bar */}
      <MobileQuickBar
        onOpenBooking={() => handleOpenBooking()}
        onOpenShiksha={handleScrollToShiksha}
      />

      {/* 5. Interactive Booking Modal */}
      <YagyaBookingModal
        key={selectedYagyaId}
        isOpen={bookingOpen}
        initialYagyaId={selectedYagyaId}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}
