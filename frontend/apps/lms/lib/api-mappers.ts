import {
  Course,
  StudentProfile,
  LiveSession,
  DoubtItem,
  Badge,
} from './lmsData';
import { LmsUser } from './api-client';

// Backend category values -> Hindi display labels (Hindi-first UI)
export const CATEGORY_LABELS: Record<string, string> = {
  vedic_science: 'वैदिक विज्ञान',
  astronomy: 'वैदिक खगोल',
  sanskrit: 'संस्कृत',
  darshan: 'दर्शन',
  mathematics: 'वैदिक गणित',
};

export function categoryLabel(value: string): string {
  return CATEGORY_LABELS[value] || value || 'वैदिक विज्ञान';
}

// ---------------------------------------------------------------------------
// Row mappers — backend DB rows -> frontend UI types (defensive defaults)
// ---------------------------------------------------------------------------

export function mapCourse(row: any): Course {
  const lessons: any[] = Array.isArray(row.lessons) ? row.lessons : [];
  return {
    id: String(row.course_id ?? row.id ?? ''),
    title: row.title || 'अज्ञात पाठ्यक्रम',
    slug: row.slug || row.code || String(row.course_id ?? row.id ?? ''),
    subtitle: row.subtitle || row.summary || '',
    description: row.description || '',
    category: categoryLabel(row.category),
    difficulty: row.difficulty || 'Beginner',
    instructor: row.instructor_name || row.instructor || 'आचार्य',
    instructorRole: row.instructor_role || 'आचार्य',
    thumbnail: row.thumbnail_url || '/favicon.svg',
    rating: Number(row.rating ?? 0),
    enrolledStudents: Number(row.enrolled_students ?? row.enrollment_count ?? 0),
    totalHours: Number(row.total_hours ?? 0),
    progressPercent: Number(row.progress_percent ?? 0),
    modules: (row.modules || []).map((m: any) => ({
      id: String(m.id ?? ''),
      title: m.title || 'मॉड्यूल',
      lessons: lessons.map((l: any) => ({
        id: String(l.id ?? ''),
        title: l.title || 'पाठ',
        duration: l.duration || '—',
        durationSeconds: Number(l.duration_seconds ?? 0),
        type: l.lesson_type || 'video',
        completed: Boolean(l.completed ?? l.is_completed),
        videoUrl: l.video_url || undefined,
        summary: l.summary || '',
      })),
    })),
  };
}

export function mapLiveSession(row: any): LiveSession {
  return {
    id: String(row.id ?? ''),
    title: row.title || 'लाइव सत्र',
    topic: row.topic || row.description || '',
    acharya: row.acharya || row.instructor_name || 'आचार्य',
    scheduledTime: row.scheduled_at || row.scheduled_time || '',
    isLive: Boolean(row.is_live ?? row.status === 'LIVE'),
    attendeesCount: Number(row.attendees_count ?? 0),
    streamUrl: row.stream_url || '',
    activePoll: row.active_poll || undefined,
  };
}

export function mapDoubt(row: any): DoubtItem {
  return {
    id: String(row.id ?? ''),
    title: row.title || 'शंका',
    description: row.description || '',
    author: row.author_name || row.author || 'साधक',
    courseTag: row.course_tag || row.course_name || 'सामान्य',
    timestamp: row.created_at || '',
    upvotes: Number(row.upvotes ?? 0),
    answersCount: Number(row.answers_count ?? 0),
    isResolved: Boolean(row.is_resolved ?? row.status === 'RESOLVED'),
    answers: (row.answers || []).map((a: any) => ({
      id: String(a.id ?? ''),
      author: a.author_name || a.author || 'आचार्य',
      role: a.role || 'student',
      text: a.text || a.answer_text || '',
      timestamp: a.created_at || '',
      isAccepted: Boolean(a.is_accepted),
      upvotes: Number(a.upvotes ?? 0),
    })),
  };
}

export function mapProfile(row: any, user: LmsUser | null): StudentProfile {
  const badges: Badge[] = (row?.badges || []).map((b: any, i: number) => ({
    id: String(b.id ?? `b-${i}`),
    name: b.name || 'बैज',
    description: b.description || '',
    icon: b.icon || 'Award',
    tier: b.tier || 'bronze',
    unlockedAt: b.unlocked_at || undefined,
    isUnlocked: Boolean(b.is_unlocked ?? true),
  }));
  return {
    name: row?.name || user?.fullName || 'साधक',
    title: row?.title || 'साधक',
    studentId: String(row?.student_id ?? row?.id ?? user?.id ?? '—'),
    gyanPoints: Number(row?.gyan_points ?? 0),
    streakDays: Number(row?.streak_days ?? 0),
    tierLevel: row?.tier || 'साधक',
    coursesEnrolled: Number(row?.courses_enrolled ?? 0),
    coursesCompleted: Number(row?.courses_completed ?? 0),
    studyHours: Number(row?.study_hours ?? 0),
    badges,
  };
}