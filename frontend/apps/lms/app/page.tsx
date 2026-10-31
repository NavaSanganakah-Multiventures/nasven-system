'use client';

import React from 'react';
import Link from 'next/link';
import { AdityaMandala3D } from '@/components/AdityaMandala3D';
import { Sparkles, ArrowRight, BookOpen, Video, Target, Award, PlayCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

export default function LandingPage() {
  const { isAuthenticated, loading } = useAuth();

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col selection:bg-amber-500 selection:text-slate-950">

      {/* Navigation */}
      <nav className="w-full border-b border-slate-800/80 bg-slate-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-md bg-amber-500/20 flex items-center justify-center text-amber-400 font-serif font-bold text-lg border border-amber-500/30">
                आ
              </div>
              <span className="font-serif font-bold text-lg tracking-wide hidden sm:block">NASVEN</span>
            </div>

            <div className="flex items-center space-x-4">
              {!loading && isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs hover:from-amber-400 transition shadow-lg shadow-amber-500/20"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link href="/login" className="text-sm font-medium text-slate-300 hover:text-amber-400 transition">
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs hover:from-amber-400 transition shadow-lg shadow-amber-500/20"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center relative overflow-hidden">

        {/* Abstract Background Elements */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-[128px] -z-10" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-rose-500/10 rounded-full blur-[128px] -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

          <div className="space-y-8 text-center lg:text-left">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-sm font-medium mx-auto lg:mx-0">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>आदित्यान्वेषण स्वाध्याय वेदिका</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold text-slate-100 font-serif leading-tight">
              Master the <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                Vedic Sciences
              </span>
            </h1>

            <p className="text-lg text-slate-400 max-w-xl mx-auto lg:mx-0">
              Embark on a transformative journey through ancient Indian astronomy, mathematics, philosophy, and Sanskrit with our immersive 3D learning platform.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-4">
              <Link
                href="/register?mode=org"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center space-x-2 transition shadow-lg shadow-amber-500/20"
              >
                <span>अपना विद्यालय/गुरुकुल बनाएँ</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/register"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-sm font-semibold flex items-center justify-center space-x-2 transition"
              >
                <PlayCircle className="w-4 h-4 text-amber-400" />
                <span>साधक के रूप में जुड़ें</span>
              </Link>
            </div>
          </div>

          <div className="flex justify-center items-center relative min-h-[400px]">
             {/* 3D Visualization */}
             <div className="absolute scale-125 sm:scale-150">
               <AdityaMandala3D size={400} />
             </div>
             <div className="absolute bottom-0 text-xs text-amber-500/50 font-mono">Interactive Celestial Model</div>
          </div>

        </div>

        {/* Features Section */}
        <div id="features" className="w-full bg-[#0a0f24]/80 py-24 border-y border-slate-800/80 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold font-serif mb-4">A Holistic Learning Experience</h2>
              <p className="text-slate-400 max-w-2xl mx-auto">Designed to bring ancient wisdom into the modern age with cutting-edge technology.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 hover:border-amber-500/30 transition group">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center mb-4 group-hover:bg-amber-500/20 transition">
                  <BookOpen className="w-6 h-6 text-amber-400" />
                </div>
                <h3 className="text-lg font-bold mb-2">Structured Courses</h3>
                <p className="text-sm text-slate-400">Step-by-step curriculum in Sanskrit, Astronomy, and Vedic Math.</p>
              </div>

              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 hover:border-rose-500/30 transition group">
                <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center mb-4 group-hover:bg-rose-500/20 transition">
                  <Video className="w-6 h-6 text-rose-400" />
                </div>
                <h3 className="text-lg font-bold mb-2">Live Vedika</h3>
                <p className="text-sm text-slate-400">Join interactive live sessions with renowned acharyas and scholars.</p>
              </div>

              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 hover:border-blue-500/30 transition group">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4 group-hover:bg-blue-500/20 transition">
                  <Target className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-lg font-bold mb-2">Adaptive Quizzes</h3>
                <p className="text-sm text-slate-400">Test your knowledge and track your progress with smart assessments.</p>
              </div>

              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 hover:border-emerald-500/30 transition group">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-4 group-hover:bg-emerald-500/20 transition">
                  <Award className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold mb-2">Gamified Learning</h3>
                <p className="text-sm text-slate-400">Earn Gyan Points, badges, and compete on the global leaderboard.</p>
              </div>

            </div>
          </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="w-full bg-[#04060d] py-12 border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">

          <div className="col-span-1 md:col-span-2 space-y-4">
            <div className="flex items-center space-x-2">
              <div className="w-6 h-6 rounded-md bg-amber-500/20 flex items-center justify-center text-amber-400 font-serif font-bold text-xs border border-amber-500/30">
                आ
              </div>
              <span className="font-serif font-bold tracking-wide">NASVEN</span>
            </div>
            <p className="text-sm text-slate-500 max-w-sm">
              NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.
              Reviving ancient wisdom through modern technology.
            </p>
          </div>

          <div>
            <h4 className="font-bold mb-4 text-slate-300">Platform</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link href="/login" className="hover:text-amber-400 transition">Sign In</Link></li>
              <li><Link href="/register" className="hover:text-amber-400 transition">Register</Link></li>
              <li><Link href="/dashboard" className="hover:text-amber-400 transition">Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-4 text-slate-300">Legal</h4>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link href="/privacy-policy" className="hover:text-amber-400 transition">Privacy Policy</Link></li>
              <li><Link href="/terms-of-service" className="hover:text-amber-400 transition">Terms of Service</Link></li>
              <li><Link href="/refund-policy" className="hover:text-amber-400 transition">Refund Policy</Link></li>
              <li><Link href="/contact" className="hover:text-amber-400 transition">Contact Us</Link></li>
            </ul>
          </div>

        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-8 border-t border-slate-800 text-xs text-slate-600 flex flex-col md:flex-row justify-between items-center">
          <p>© {new Date().getFullYear()} Navasanganakah Multiventures. All rights reserved.</p>
          <div className="flex space-x-4 mt-4 md:mt-0">
            <span>CIN: U62011MP2026OPC087708</span>
            <span>PAN: AAMCN2157L</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
