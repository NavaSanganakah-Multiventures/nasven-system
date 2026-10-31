'use client';

import React from 'react';
import {
  Sun,
  Flame,
  Award,
  Video,
  BookOpen,
  HelpCircle,
  FileText,
  MapPin,
  TrendingUp,
  Search,
  Bell,
  Sparkles,
  LogOut,
  Users,
  GraduationCap,
} from 'lucide-react';
import { StudentProfile } from '@/lib/lmsData';
import { useAuth } from '@/components/AuthProvider';
import { OrgSwitcher } from '@/components/OrgSwitcher';
import { getStoredMemberships } from '@/lib/api-client';

interface NavbarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  profile: StudentProfile;
  liveNowCount: number;
  isManager: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onTabChange,
  profile,
  liveNowCount,
  isManager,
}) => {
  const { logout } = useAuth();
  const activeOrg = getStoredMemberships()?.find((m) => m.isActiveOrg);
  const isSchoolMode = ['SCHOOL', 'COLLEGE', 'UNIVERSITY'].includes(activeOrg?.orgType || '');
  const navItems = [
    { id: 'dashboard', label: 'स्वाध्याय कक्ष', icon: BookOpen },
    {
      id: 'live',
      label: 'लाइव वेदिका',
      icon: Video,
      badge: liveNowCount > 0 ? 'LIVE' : undefined,
    },
    { id: 'doubts', label: 'संशय समाधान', icon: HelpCircle },
    { id: 'quizzes', label: 'परीक्षा एवं क्विज़', icon: Award },
    { id: 'notes', label: 'ज्ञान पत्रिका', icon: FileText },
    { id: 'path', label: 'शिक्षण पथ व रिपोर्ट', icon: MapPin },
    { id: 'gamification', label: 'साधना रैंकिंग', icon: TrendingUp },
    ...(isSchoolMode ? [{ id: 'school', label: 'विद्यालय प्रबंधन', icon: GraduationCap }] : []),
    ...(isManager ? [{ id: 'members', label: 'सदस्य प्रबंधन', icon: Users }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-xl">
      {/* Top Banner with Brand & Real-time Stats */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div
            onClick={() => onTabChange('dashboard')}
            className="flex items-center space-x-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-300 p-[1px] shadow-lg shadow-amber-500/20 group-hover:shadow-amber-500/40 transition">
              <div className="w-full h-full bg-[#080d1e] rounded-[11px] flex items-center justify-center">
                <Sun className="w-5 h-5 text-amber-400 group-hover:rotate-45 transition-transform duration-500" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg tracking-wider text-slate-100 font-serif">
                  आदित्यान्वेषण
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
                  स्वाध्याय वेदिका
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Self-Study & Live Knowledge Hub • NASVEN
              </p>
            </div>
          </div>

          {/* Gamification Stats HUD */}
          <div className="hidden md:flex items-center space-x-4">
            {/* Multi-Org Switcher (only when user has >1 org) */}
            <OrgSwitcher />

            {/* Gyan Points */}
            <div
              onClick={() => onTabChange('gamification')}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-amber-500/30 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <div className="text-left">
                <div className="text-[10px] text-slate-400 leading-none">ज्ञान अंक (XP)</div>
                <div className="text-sm font-semibold text-amber-300 leading-tight">
                  {profile.gyanPoints.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Streak */}
            <div
              onClick={() => onTabChange('gamification')}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-orange-500/30 transition cursor-pointer"
            >
              <Flame className="w-4 h-4 text-orange-500 animate-bounce" />
              <div className="text-left">
                <div className="text-[10px] text-slate-400 leading-none">तपस्या स्ट्रीक</div>
                <div className="text-sm font-semibold text-orange-400 leading-tight">
                  {profile.streakDays} दिन
                </div>
              </div>
            </div>

            {/* Level Tier */}
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
              <Award className="w-4 h-4 text-sky-400" />
              <div className="text-left">
                <div className="text-[10px] text-slate-400 leading-none">श्रेणी</div>
                <div className="text-xs font-medium text-sky-300 leading-tight">
                  {profile.tierLevel}
                </div>
              </div>
            </div>

            {/* Student Avatar / Info & Logout */}
            <div className="flex items-center space-x-3 pl-3 border-l border-slate-800">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-400 to-sky-400 flex items-center justify-center text-slate-950 font-bold text-xs">
                {profile.name.charAt(0)}
              </div>
              <div className="text-left hidden lg:block">
                <div className="text-xs font-medium text-slate-200">{profile.name}</div>
                <div className="text-[10px] text-slate-500 font-mono">{profile.studentId}</div>
              </div>
              <button
                onClick={() => logout()}
                title="प्रस्थान करें (Sign Out)"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-900 border border-transparent hover:border-slate-800 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Modular Navigation Bar Tabs */}
        <div className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2.5 no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 shadow-sm shadow-amber-500/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="flex items-center space-x-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    <span>{item.badge}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
