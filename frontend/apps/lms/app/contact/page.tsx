import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Phone, MapPin } from 'lucide-react';

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <Link href="/" className="inline-flex items-center space-x-2 text-amber-500 hover:text-amber-400 transition mb-8 text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        <div className="bg-slate-900/50 border border-slate-800/80 rounded-3xl p-8 sm:p-12 shadow-2xl">
          <h1 className="text-3xl font-bold font-serif mb-6">Contact Us</h1>
          <p className="text-slate-400 mb-8">We would love to hear from you. Reach out to us using the contact details below.</p>

          <div className="space-y-6">
            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Email Address</h3>
                <p className="text-sm text-slate-400 mt-1">support@nasven.com</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Phone Number</h3>
                <p className="text-sm text-slate-400 mt-1">+91 (placeholder)</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Office Address</h3>
                <p className="text-sm text-slate-400 mt-1">
                  NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED<br />
                  Madhya Pradesh, India
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
