'use client';

import React, { useState } from 'react';
import {
  Sun,
  PlayCircle,
  Video,
  Award,
  BookOpen,
  HelpCircle,
  TrendingUp,
  Clock,
  Sparkles,
  ChevronRight,
  Filter,
} from 'lucide-react';
import {
  INITIAL_COURSES,
  INITIAL_STUDENT_PROFILE,
  INITIAL_LIVE_SESSIONS,
  INITIAL_DOUBTS,
  Course,
  StudentProfile,
  DoubtItem,
} from '@/lib/lmsData';
import { AdityaMandala3D } from '@/components/AdityaMandala3D';
import { Navbar } from '@/components/Navbar';
import { CourseCard } from '@/components/CourseCard';
import { CourseViewerModal } from '@/components/CourseViewerModal';
import { LiveVedikaView } from '@/components/LiveVedikaView';
import { DoubtSolverView } from '@/components/DoubtSolverView';
import { QuizEngineView } from '@/components/QuizEngineView';
import { NotesVaultView } from '@/components/NotesVaultView';
import { LearningPathView } from '@/components/LearningPathView';
import { GamificationView } from '@/components/GamificationView';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [profile, setProfile] = useState<StudentProfile>(INITIAL_STUDENT_PROFILE);
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [liveSessions, setLiveSessions] = useState(INITIAL_LIVE_SESSIONS);
  const [doubts, setDoubts] = useState<DoubtItem[]>(INITIAL_DOUBTS);
  const [selectedCourseViewer, setSelectedCourseViewer] = useState<Course | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  // Update profile name based on auth user
  // (Moving out of effect to avoid setState in effect, computing it directly if available)
  const displayProfile = user && user.fullName
    ? { ...profile, name: user.fullName }
    : profile;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  // Handle lesson completion with dynamic recalculation of course progress
  const handleLessonComplete = (courseId: string, lessonId: string) => {
    setCourses((prevCourses) =>
      prevCourses.map((c) => {
        if (c.id !== courseId) return c;
        let total = 0;
        let completed = 0;
        const updatedModules = c.modules.map((m) => {
          const updatedLessons = m.lessons.map((l) => {
            total += 1;
            if (l.id === lessonId || l.completed) {
              completed += 1;
              return { ...l, completed: true };
            }
            return l;
          });
          return { ...m, lessons: updatedLessons };
        });

        const newPercent = Math.round((completed / (total || 1)) * 100);
        return { ...c, modules: updatedModules, progressPercent: newPercent };
      })
    );

    // Award Gyan Points (+30 XP)
    setProfile((prev) => ({
      ...prev,
      gyanPoints: prev.gyanPoints + 30,
      studyHours: +(prev.studyHours + 0.4).toFixed(1),
    }));
  };

  const handleQuizCompleted = (percentage: number, xpEarned: number) => {
    setProfile((prev) => ({
      ...prev,
      gyanPoints: prev.gyanPoints + xpEarned,
    }));
  };

  const handleClaimDailyBonus = () => {
    setProfile((prev) => ({
      ...prev,
      gyanPoints: prev.gyanPoints + 50,
      streakDays: prev.streakDays + 1,
    }));
  };

  const handleAddDoubt = (newDoubt: DoubtItem) => {
    setDoubts([newDoubt, ...doubts]);
    setProfile((prev) => ({
      ...prev,
      gyanPoints: prev.gyanPoints + 10,
    }));
  };

  const filteredCourses =
    categoryFilter === 'All'
      ? courses
      : courses.filter((c) => c.category.toLowerCase() === categoryFilter.toLowerCase());

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">
      {/* Top Navigation */}
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        profile={profile}
        liveNowCount={liveSessions.filter((s) => s.isLive).length}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* VIEW 1: DASHBOARD & COURSES */}
        {currentTab === 'dashboard' && (
          <div className="space-y-8">
            {/* Hero Banner with 3D Mandala & Quick Resume */}
            <div className="relative rounded-3xl bg-gradient-to-r from-slate-950 via-[#0a0f24] to-[#131b38] border border-slate-800/80 p-6 sm:p-8 overflow-hidden shadow-2xl">
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                {/* Left: Greeting & Mission */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-medium">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>स्वाध्यायान्मा प्रमदः • आत्म-अन्वेषण वेदिका</span>
                  </div>

                  <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-100 tracking-tight font-serif leading-tight">
                    प्रणाम, <span className="text-amber-400">{displayProfile.name}</span>!
                  </h1>

                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                    आदित्यान्वेषण स्वाध्याय वेदिका में आपका स्वागत है। आज का आपका अध्ययन लक्ष्य:{' '}
                    <strong className="text-amber-300">&ldquo;सूर्य सिद्धान्त: अयनांश एवं भचक्र&rdquo;</strong>{' '}
                    सत्र पूर्ण करना है।
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      onClick={() => setSelectedCourseViewer(courses[0])}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-bold text-xs flex items-center space-x-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>दैनिक स्वाध्याय जारी रखें</span>
                    </button>

                    <button
                      onClick={() => setCurrentTab('live')}
                      className="px-4 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold flex items-center space-x-2 transition cursor-pointer"
                    >
                      <Video className="w-4 h-4 text-rose-400 animate-pulse" />
                      <span>लाइव वेदिका में प्रवेश करें</span>
                    </button>
                  </div>
                </div>

                {/* Right: 3D Celestial Gyroscope / Aditya Mandala */}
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

            {/* Courses Section */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-100 font-serif flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-amber-400" />
                    <span>नामांकित स्वाध्याय पाठ्यक्रम (Courses)</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    प्रामाणिक वैदिक विज्ञान, दर्शन, संस्कृत एवं गणितीय ज्ञान-श्रृंखला
                  </p>
                </div>

                {/* Category Filters */}
                <div className="flex items-center space-x-1.5 overflow-x-auto text-xs py-1">
                  {['All', 'Astronomy', 'Sanskrit', 'Darshan', 'Mathematics'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap ${
                        categoryFilter === cat
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                      }`}
                    >
                      {cat === 'All' ? 'सभी विषय' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Course Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onOpenViewer={setSelectedCourseViewer}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: LIVE VEDIKA */}
        {currentTab === 'live' && <LiveVedikaView sessions={liveSessions} />}

        {/* VIEW 3: DOUBTS SOLVING */}
        {currentTab === 'doubts' && (
          <DoubtSolverView doubts={doubts} onAddDoubt={handleAddDoubt} />
        )}

        {/* VIEW 4: QUIZZES */}
        {currentTab === 'quizzes' && (
          <QuizEngineView onQuizCompleted={handleQuizCompleted} />
        )}

        {/* VIEW 5: NOTES VAULT */}
        {currentTab === 'notes' && <NotesVaultView />}

        {/* VIEW 6: LEARNING PATH */}
        {currentTab === 'path' && <LearningPathView profile={displayProfile} />}

        {/* VIEW 7: GAMIFICATION */}
        {currentTab === 'gamification' && (
          <GamificationView profile={displayProfile} onClaimDailyBonus={handleClaimDailyBonus} />
        )}
      </main>

      {/* Course Lesson Viewer Modal */}
      <CourseViewerModal
        course={selectedCourseViewer}
        onClose={() => setSelectedCourseViewer(null)}
        onLessonComplete={handleLessonComplete}
      />

      {/* Footer */}
      <footer className="w-full border-t border-slate-800/80 bg-[#04060d] py-6 mt-12 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 rounded-md bg-amber-500/20 flex items-center justify-center text-amber-400 font-serif font-bold text-xs border border-amber-500/30">
              आ
            </div>
            <div>
              <span className="font-semibold text-slate-300">
                NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
              </span>
              <span className="text-[11px] text-slate-500 block">
                Trade Name: &ldquo;NASVEN&rdquo; • CIN: U62011MP2026OPC087708 | PAN: AAMCN2157L
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-6 text-[11px]">
            <span>Zoho Catalyst Datastore (India DC)</span>
            <span>Zoho Catalyst AppSail & Linux VPS Engine</span>
            <span>DPDP Act 2023 Compliant</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
