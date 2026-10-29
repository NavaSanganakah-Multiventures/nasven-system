import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="inline-flex items-center space-x-2 text-amber-500 hover:text-amber-400 transition mb-8 text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="bg-slate-900/50 border border-slate-800/80 rounded-3xl p-8 sm:p-12 shadow-2xl">
          <h1 className="text-3xl font-bold font-serif mb-6">Privacy Policy</h1>
          <div className="prose prose-invert prose-amber max-w-none text-sm text-slate-300">
            <p className="mb-4">Last updated: {new Date().toLocaleDateString()}</p>
            <p>Welcome to Adityanveshan Swadhyaya Vedika, operated by Navasanganakah Multiventures (OPC) Private Limited.</p>
            <p>This is a placeholder for the Privacy Policy. We are committed to protecting your personal data and respecting your privacy.</p>
            <h3 className="text-xl font-bold text-slate-200 mt-6 mb-3">1. Information We Collect</h3>
            <p>We collect information you provide directly to us when you create an account, enroll in a course, or contact support.</p>
            <h3 className="text-xl font-bold text-slate-200 mt-6 mb-3">2. How We Use Your Information</h3>
            <p>We use the information we collect to provide, maintain, and improve our services.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
