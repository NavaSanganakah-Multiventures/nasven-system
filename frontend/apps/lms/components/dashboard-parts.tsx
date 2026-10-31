'use client';

import React from 'react';
import {
  Sun,
  PlayCircle,
  Video,
  Award,
  BookOpen,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { AdityaMandala3D } from '@/components/AdityaMandala3D';
import { StudentProfile, Course } from '@/lib/lmsData';

/** भूमिका-पट्टिका (role badge row) */
export function RoleBadges({ roleLabel, isManager }: { roleLabel: string; isManager: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px]">
      <span className="px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 font-mono">
        भूमिका: {roleLabel}
      </span>
      {isManager && (
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono inline-flex items-center gap-1">
          <ShieldCheck className="w-3 h-3" /> व्यवस्थापक अधिकार सक्रिय
        </span>
      )}
    </div>
  );
}

interface HeroProps {
  profile: StudentProfile;
  isManager: boolean;
  courses: Course[];
  onResume: () => void;
  onLive: () => void;
}

/** स्वागत-पट्टिका (hero banner) */
export function DashboardHero({ profile, isManager, courses, onResume, onLive }: HeroProps) {
  return (
    <div className="relative rounded-3xl bg-gradient-to-r from-slate-950 via-[#0a0f24] to-[#131b38] border border-slate-800/80 p-6 sm:p-8 overflow-hidden shadow-2xl">
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>स्वाध्यायान्मा प्रमदः • आत्म-अन्वेषण वेदिका</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-100 tracking-tight font-serif leading-tight">
            प्रणाम, <span className="text-amber-400">{profile.name}</span>!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            {isManager
              ? 'व्यवस्थापक दृश्य — पाठ्यक्रम, लाइव सत्र एवं विद्यालय प्रबंधन की देखरेख के लिए सभी सुविधाएँ उपलब्ध हैं।'
              : 'आदित्यान्वेषण स्वाध्याय वेदिका में आपका स्वागत है। अपने नामांकित पाठ्यक्रमों से अध्ययन जारी रखें।'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {courses.length > 0 && (
              <button
                onClick={onResume}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs flex items-center space-x-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                <span>स्वाध्याय जारी रखें</span>
              </button>
            )}
            <button
              onClick={onLive}
              className="px-4 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold flex items-center space-x-2 transition cursor-pointer"
            >
              <Video className="w-4 h-4 text-rose-400 animate-pulse" />
              <span>लाइव वेदिका में प्रवेश करें</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-4 flex items-center justify-center">
          <div className="relative group">
            <AdityaMandala3D size={240} />
            <div className="text-center text-[10px] text-amber-400/80 font-mono tracking-wider mt-1">
              आदित्य ज्ञान-मण्डल • 3D INTERACTIVE
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** शीघ्र आँकड़े (quick stats) */
export function DashboardStats({ profile }: { profile: StudentProfile }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard icon={<Award className="w-4 h-4 text-amber-400" />} label="ज्ञान अंक" value={profile.gyanPoints} />
      <StatCard icon={<Sun className="w-4 h-4 text-orange-400" />} label="दैनिक श्रृंखला" value={`${profile.streakDays} दिन`} />
      <StatCard icon={<BookOpen className="w-4 h-4 text-emerald-400" />} label="नामांकित" value={profile.coursesEnrolled} />
      <StatCard icon={<Sparkles className="w-4 h-4 text-sky-400" />} label="स्तर" value={profile.tierLevel} small />
    </div>
  );
}

function StatCard({ icon, label, value, small }: { icon: React.ReactNode; label: string; value: number | string; small?: boolean }) {
  return (
    <div className="bg-[#0b101f] border border-slate-800/80 rounded-xl p-4">
      <div className="flex items-center gap-2 text-slate-400 text-xs mb-1">
        {icon}
        <span>{label}</span>
      </div>
      <p className={`${small ? 'text-sm' : 'text-2xl'} font-bold font-mono text-slate-100`}>{value}</p>
    </div>
  );
}