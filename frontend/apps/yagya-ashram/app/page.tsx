'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Primary Landing View
 */

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { YagyaServices } from '@/components/YagyaServices';
import { AshramProjects } from '@/components/AshramProjects';
import { DailyPanchangWidget } from '@/components/DailyPanchangWidget';
import { YagyaFaq } from '@/components/YagyaFaq';
import { YagyaBookingModal } from '@/components/YagyaBookingModal';
import { DonationSection } from '@/components/DonationSection';
import { Footer } from '@/components/Footer';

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
    <div className="min-h-screen bg-[#080c16] text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black">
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

        {/* Vedic Yagyas & Anushthans */}
        <YagyaServices onSelectYagya={(id) => handleOpenBooking(id)} />

        {/* Flagship Ashram Projects (Gurukul, Goshala, Annakshetra, Sadhana) */}
        <AshramProjects onOpenDonation={handleScrollToDonation} />

        {/* Vedic FAQs & Scientific Shastriya Samadhan */}
        <YagyaFaq />

        {/* Transparent Seva & Contribution */}
        <DonationSection />
      </main>

      {/* 3. Divine Footer */}
      <Footer />

      {/* 4. Interactive Booking Modal */}
      <YagyaBookingModal
        isOpen={bookingOpen}
        initialYagyaId={selectedYagyaId}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}
