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
import { DonationSection } from '@/components/DonationSection';
import { Footer } from '@/components/Footer';
import { MobileQuickBar } from '@/components/MobileQuickBar';
import { YagyaBookingModal } from '@/components/YagyaBookingModal';

export default function Home() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedYagyaId, setSelectedYagyaId] = useState('agnihotra');

  const handleOpenBooking = (yagyaId?: string) => {
    if (yagyaId) setSelectedYagyaId(yagyaId);
    setBookingOpen(true);
  };

  const handleScrollToDonation = () => {
    const el = document.getElementById('donation');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#080c16] text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black pb-16 md:pb-0">
      {/* 1. Header Navigation */}
      <Navbar
        onOpenBooking={() => handleOpenBooking()}
        onOpenDonation={handleScrollToDonation}
      />

      {/* 2. Main Body Content */}
      <main className="flex-grow">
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

        {/* Flagship Ashram Seva Projects */}
        <AshramProjects onOpenDonation={handleScrollToDonation} />

        {/* Devotee Testimonials & Faith Experiences */}
        <YajmanTestimonials />

        {/* Vedic FAQs & Scientific Shastriya Samadhan */}
        <YagyaFaq />

        {/* Transparent Seva & Contribution */}
        <DonationSection />
      </main>

      {/* 3. Divine Footer */}
      <Footer />

      {/* 4. Mobile Sticky Quick Action Bar */}
      <MobileQuickBar
        onOpenBooking={() => handleOpenBooking()}
        onOpenDonation={handleScrollToDonation}
      />

      {/* 5. Interactive Booking Modal */}
      <YagyaBookingModal
        isOpen={bookingOpen}
        initialYagyaId={selectedYagyaId}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}
