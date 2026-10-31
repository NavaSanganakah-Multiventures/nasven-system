'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, AlertTriangle } from 'lucide-react';
import { Course, StudentProfile, DoubtItem, LiveSession } from '@/lib/lmsData';
import { lmsAPI, getStoredUser, LmsUser } from '@/lib/api';
import { RoleBadges, DashboardHero, DashboardStats } from '@/components/dashboard-parts';
import { CourseManagerView } from '@/components/CourseManagerView';
import { MemberManagementView } from '@/components/MemberManagementView';
import { SchoolErpView } from '@/components/school/SchoolErpView';
import { EntitlementsStrip } from '@/components/EntitlementsStrip';
import { getStoredMemberships } from '@/lib/api-client';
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
import { subscriptionAPI, EntitlementsData } from '@/lib/api-plans';

const EMPTY_PROFILE: StudentProfile = {
  name: 'साधक',
  title: 'साधक',
  studentId: '—',
  gyanPoints: 0,
  streakDays: 0,
  tierLevel: 'साधक',
  coursesEnrolled: 0,
  coursesCompleted: 0,
  studyHours: 0,
  badges: [],
};

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'स्वामी',
  ADMIN: 'व्यवस्थापक',
  MANAGER: 'प्रबंधक',
  STAFF: 'आचार्य-सहायक',
  STUDENT: 'साधक',
  MEMBER: 'सदस्य',
};

export default function DashboardPage() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [profile, setProfile] = useState<StudentProfile>(EMPTY_PROFILE);
  const [courses, setCourses] = useState<Course[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSession[]>([]);
  const [doubts, setDoubts] = useState<DoubtItem[]>([]);
  const [selectedCourseViewer, setSelectedCourseViewer] = useState<Course | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementsData | null>(null);

  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.push('/login');
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let ignore = false;
    (async () => {
      setLoading(true);
      const [profRes, courseRes, liveRes, doubtRes] = await Promise.all([
        lmsAPI.getProfile(),
        lmsAPI.getCourses(),
        lmsAPI.getLiveSessions(),
        lmsAPI.getDoubts(),
      ]);
      if (ignore) return;
      if (profRes.success && profRes.data) setProfile(profRes.data);
      if (courseRes.success && Array.isArray(courseRes.data)) setCourses(courseRes.data);
      if (liveRes.success && Array.isArray(liveRes.data)) setLiveSessions(liveRes.data);
      if (doubtRes.success && Array.isArray(doubtRes.data)) setDoubts(doubtRes.data);
      subscriptionAPI.getEntitlements().then((e) => {
        if (!ignore && e.success && e.data) setEntitlements(e.data);
      });
      const errors = [profRes, courseRes, liveRes, doubtRes]
        .filter((r) => !r.success)
        .map((r) => (r as any).message)
        .join(' ');
      setDataError(errors || null);
      setLoading(false);
    })();
    return () => {
      ignore = true;
    };
  }, [isAuthenticated]);

  const reloadCourses = async () => {
    const courseRes = await lmsAPI.getCourses();
    if (courseRes.success && Array.isArray(courseRes.data)) setCourses(courseRes.data);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
      </div>
    );
  }
  if (!isAuthenticated) return null;

  const stored = getStoredUser() as LmsUser | null;
  const roleLabel = ROLE_LABELS[stored?.role || user?.role || 'STUDENT'] || 'साधक';
  const isManager = ['OWNER', 'ADMIN', 'MANAGER', 'STAFF'].includes(stored?.role || user?.role || '');
  const displayProfile = user?.fullName ? { ...profile, name: user.fullName } : profile;

  // School ERP mode: active org type SCHOOL/COLLEGE/UNIVERSITY par dikhega
  const activeMembership = getStoredMemberships()?.find((m) => m.isActiveOrg);
  const isSchoolMode = ['SCHOOL', 'COLLEGE', 'UNIVERSITY'].includes(activeMembership?.orgType || '');

  const handleLessonComplete = (courseId: string, lessonId: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id !== courseId) return c;
        let total = 0;
        let completed = 0;
        const updatedModules = c.modules.map((m) => ({
          ...m,
          lessons: m.lessons.map((l) => {
            total += 1;
            if (l.id === lessonId || l.completed) completed += 1;
            return l.id === lessonId ? { ...l, completed: true } : l;
          }),
        }));
        return { ...c, modules: updatedModules, progressPercent: Math.round((completed / (total || 1)) * 100) };
      })
    );
    lmsAPI.updateProgress({ courseId, moduleId: 'course', lessonId, progressPercent: 100 }).catch(() => undefined);
  };

  const handleQuizCompleted = async () => {
    const g = await lmsAPI.getGamificationProfile();
    if (g.success && g.data) setProfile({ ...profile, gyanPoints: g.data.gyanPoints, streakDays: g.data.streakDays });
  };

  const handleAddDoubt = async (newDoubt: DoubtItem) => {
    setDoubts([newDoubt, ...doubts]);
  };

  const filteredCourses =
    categoryFilter === 'All'
      ? courses
      : courses.filter((c) => c.category.toLowerCase() === categoryFilter.toLowerCase());

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        profile={displayProfile}
        liveNowCount={liveSessions.filter((s) => s.isLive).length}
        isManager={isManager}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        <RoleBadges roleLabel={roleLabel} isManager={isManager} />

        {dataError && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{dataError}</span>
          </div>
        )}

        {entitlements && isManager && <EntitlementsStrip entitlements={entitlements} />}

        {currentTab === 'dashboard' && (
          <div className="space-y-8">
            <DashboardHero
              profile={displayProfile}
              isManager={isManager}
              courses={courses}
              onResume={() => setSelectedCourseViewer(courses[0])}
              onLive={() => setCurrentTab('live')}
            />

            {/* Manager: course management */}
            {isManager && <CourseManagerView onChanged={reloadCourses} />}

            {/* Courses Section */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-100 font-serif flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-amber-400" />
                    <span>स्वाध्याय पाठ्यक्रम</span>
                  </h2>
                  <p className="text-xs text-slate-400">प्रामाणिक वैदिक विज्ञान, दर्शन, संस्कृत एवं गणितीय ज्ञान-श्रृंखला</p>
                </div>
                <div className="flex items-center space-x-1.5 overflow-x-auto text-xs py-1">
                  {['All', 'वैदिक विज्ञान', 'वैदिक खगोल', 'संस्कृत', 'दर्शन', 'वैदिक गणित'].map((cat) => (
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

              {loading ? (
                <div className="py-16 flex justify-center">
                  <div className="w-8 h-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
                </div>
              ) : filteredCourses.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-sm border border-dashed border-slate-800 rounded-2xl">
                  अभी कोई पाठ्यक्रम उपलब्ध नहीं है — शीघ्र ही नई ज्ञान-श्रृंखला प्रारंभ होगी।
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {filteredCourses.map((course) => (
                    <CourseCard key={course.id} course={course} onOpenViewer={setSelectedCourseViewer} />
                  ))}
                </div>
              )}
            </div>

            {/* Quick stats */}
            <DashboardStats profile={displayProfile} />
          </div>
        )}

        {currentTab === 'live' && <LiveVedikaView sessions={liveSessions} />}
        {currentTab === 'doubts' && <DoubtSolverView doubts={doubts} onAddDoubt={handleAddDoubt} />}
        {currentTab === 'quizzes' && <QuizEngineView onQuizCompleted={handleQuizCompleted} />}
        {currentTab === 'notes' && <NotesVaultView />}
        {currentTab === 'members' && isManager && <MemberManagementView />}
        {currentTab === 'school' && isSchoolMode && <SchoolErpView isManager={isManager} />}
        {currentTab === 'path' && <LearningPathView profile={displayProfile} />}
        {currentTab === 'gamification' && (
          <GamificationView profile={displayProfile} onClaimDailyBonus={() => undefined} />
        )}
      </main>

      <CourseViewerModal
        course={selectedCourseViewer}
        onClose={() => setSelectedCourseViewer(null)}
        onLessonComplete={handleLessonComplete}
      />

      <footer className="w-full border-t border-slate-800/80 bg-[#04060d] py-6 mt-12 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 rounded-md bg-amber-500/20 flex items-center justify-center text-amber-400 font-serif font-bold text-xs border border-amber-500/30">आ</div>
            <div>
              <span className="font-semibold text-slate-300">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED</span>
              <span className="text-[11px] text-slate-500 block">Trade Name: &ldquo;NASVEN&rdquo; • CIN: U62011MP2026OPC087708 | PAN: AAMCN2157L</span>
            </div>
          </div>
          <div className="flex items-center space-x-6 text-[11px]">
            <span>NASVEN Sovereign VPS Engine (India)</span>
            <span>100% Self-Hosted PostgreSQL</span>
            <span>DPDP Act 2023 Compliant</span>
          </div>
        </div>
      </footer>
    </div>
  );
}