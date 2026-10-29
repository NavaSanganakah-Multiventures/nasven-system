'use client';

import React, { useState } from 'react';
import {
  Award,
  Flame,
  Sparkles,
  Trophy,
  Sun,
  Shield,
  CheckCircle,
  HelpCircle,
  Compass,
  Star,
  Users,
} from 'lucide-react';
import { StudentProfile, Badge } from '@/lib/lmsData';
import confetti from 'canvas-confetti';

interface GamificationViewProps {
  profile: StudentProfile;
  onClaimDailyBonus: () => void;
}

export const GamificationView: React.FC<GamificationViewProps> = ({
  profile,
  onClaimDailyBonus,
}) => {
  const [claimedToday, setClaimedToday] = useState(false);

  const leaderboardUsers = [
    { rank: 1, name: 'केशव माधव जोशी', title: 'विद्वान (Tier V)', xp: 3820, streak: 28, avatar: 'के' },
    { rank: 2, name: 'आदित्य नारायण शर्मा (आप)', title: 'अन्वेषक (Tier IV)', xp: profile.gyanPoints, streak: profile.streakDays, avatar: 'आ', isCurrent: true },
    { rank: 3, name: 'विदुषी गर्ग', title: 'साधक (Tier III)', xp: 2310, streak: 12, avatar: 'वि' },
    { rank: 4, name: 'चिन्मय शर्मा', title: 'साधक (Tier III)', xp: 2190, streak: 9, avatar: 'चि' },
    { rank: 5, name: 'रोहित वाजपेयी', title: 'जिज्ञासु (Tier II)', xp: 1850, streak: 6, avatar: 'रो' },
  ];

  const handleClaim = () => {
    if (claimedToday) return;
    setClaimedToday(true);
    onClaimDailyBonus();
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 },
      colors: ['#F59E0B', '#EF4444', '#10B981'],
    });
  };

  const renderBadgeIcon = (icon: string) => {
    switch (icon) {
      case 'Sun':
        return <Sun className="w-5 h-5 text-amber-400" />;
      case 'Award':
        return <Award className="w-5 h-5 text-purple-400" />;
      case 'HelpCircle':
        return <HelpCircle className="w-5 h-5 text-sky-400" />;
      case 'Compass':
        return <Compass className="w-5 h-5 text-slate-500" />;
      default:
        return <Sparkles className="w-5 h-5 text-amber-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-amber-950/30 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            साधना व तपस्या गेमिफिकेशन
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            ज्ञान अंक (XP) एवं साधना रैंकिंग
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            प्रतिदिन अध्ययन करें, निरंतरता स्ट्रीक बनाए रखें और शास्त्र उपाधियां अर्जित करें
          </p>
        </div>

        <button
          onClick={handleClaim}
          disabled={claimedToday}
          className={`mt-4 sm:mt-0 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer ${
            claimedToday
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 text-slate-950 shadow-lg shadow-orange-500/20'
          }`}
        >
          <Flame className="w-4 h-4 text-slate-950" />
          <span>{claimedToday ? 'आज का बोनस प्राप्त!' : 'दैनिक साधना बोनस (+50 XP)'}</span>
        </button>
      </div>

      {/* Grid: Badges Left, Leaderboard Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Badges & Sadhana Milestones */}
        <div className="lg:col-span-2 space-y-6">
          {/* Level Progress Meter */}
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-400">वर्तमान शास्त्र श्रेणी:</span>
                <h3 className="text-lg font-bold text-amber-300 font-serif">{profile.tierLevel}</h3>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400">अगला स्तर:</span>
                <p className="text-xs font-semibold text-sky-400">आदित्य साधक (3,000 XP)</p>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 rounded-full transition-all duration-500"
                style={{ width: `${(profile.gyanPoints / 3000) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 font-mono">
              <span>{profile.gyanPoints} XP</span>
              <span>3,000 XP (550 XP शेष)</span>
            </div>
          </div>

          {/* Badges Collection Showcase */}
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 font-serif">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>अर्जित शास्त्र अलंकरण (Badges Gallery)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {profile.badges.map((badge) => (
                <div
                  key={badge.id}
                  className={`p-4 rounded-xl border text-xs flex items-start space-x-3 transition ${
                    badge.isUnlocked
                      ? 'border-amber-500/30 bg-amber-500/5 text-slate-200'
                      : 'border-slate-800/40 bg-slate-950/30 text-slate-500 opacity-60'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      badge.isUnlocked
                        ? 'bg-amber-500/10 border border-amber-500/30'
                        : 'bg-slate-900 border border-slate-800'
                    }`}
                  >
                    {renderBadgeIcon(badge.icon)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-slate-100">{badge.name}</h4>
                      {badge.isUnlocked && (
                        <span className="text-[10px] text-amber-400 font-mono">अर्जित</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{badge.description}</p>
                    {badge.unlockedAt && (
                      <span className="text-[10px] text-slate-500 font-mono block">
                        दिनांक: {badge.unlockedAt}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Sadhana Leaderboard */}
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2 font-serif">
                <Users className="w-4 h-4 text-sky-400" />
                <span>साधना लीडरबोर्ड (Rankings)</span>
              </h3>
              <span className="text-[11px] text-amber-400 font-mono">अक्टूबर 2026</span>
            </div>

            <div className="space-y-2.5">
              {leaderboardUsers.map((user) => (
                <div
                  key={user.rank}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between transition ${
                    user.isCurrent
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800/80 bg-slate-950/50 text-slate-300'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold font-mono text-xs ${
                        user.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : user.rank === 2
                          ? 'bg-sky-400 text-slate-950'
                          : user.rank === 3
                          ? 'bg-orange-400 text-slate-950'
                          : 'text-slate-500'
                      }`}
                    >
                      {user.rank}
                    </span>

                    <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-xs text-amber-300 font-bold border border-slate-700">
                      {user.avatar}
                    </div>

                    <div>
                      <div className="font-semibold text-slate-100">{user.name}</div>
                      <div className="text-[10px] text-slate-500">{user.title}</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono font-bold text-amber-400">{user.xp} XP</div>
                    <div className="text-[10px] text-orange-400 flex items-center justify-end space-x-1">
                      <Flame className="w-3 h-3" />
                      <span>{user.streak} दिन</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 text-center">
            साधना अंक प्रतिदिन रात्रि 12:00 बजे सिंक किए जाते हैं।
          </div>
        </div>
      </div>
    </div>
  );
};
