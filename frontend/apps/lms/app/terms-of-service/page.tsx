import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="inline-flex items-center space-x-2 text-amber-500 hover:text-amber-400 transition mb-8 text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="bg-slate-900/50 border border-slate-800/80 rounded-3xl p-8 sm:p-12 shadow-2xl">
          <h1 className="text-3xl font-bold font-serif mb-6">Terms of Service</h1>
          <div className="prose prose-invert prose-amber max-w-none text-sm text-slate-300">
            <p className="mb-4">Last updated: {new Date().toLocaleDateString()}</p>
            <p>Please read these Terms of Service carefully before using our platform.</p>
            <h3 className="text-xl font-bold text-slate-200 mt-6 mb-3">1. Acceptance of Terms</h3>
            <p>By accessing or using the Adityanveshan platform, you agree to be bound by these Terms.</p>
            <h3 className="text-xl font-bold text-slate-200 mt-6 mb-3">2. User Accounts</h3>
            <p>You must provide accurate and complete information when creating an account.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
