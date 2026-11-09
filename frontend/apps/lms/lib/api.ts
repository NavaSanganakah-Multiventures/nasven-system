// LMS API — real backend endpoints (backend/docs/lms.md)
// Re-exports the client primitives for existing consumers (AuthProvider).

import { withRefresh, parseResult, networkError, getStoredUser } from './api-client';
import { mapCourse, mapLiveSession, mapDoubt, mapProfile } from './api-mappers';

export * from './api-client';
export { authAPI } from './api-auth';

async function fetchCourses(path: string, fallback: string) {
  try {
    const res = await withRefresh(path);
    const result = await parseResult(res, fallback);
    if (result.success) {
      const rows = result.data?.courses || result.data?.rows || [];
      return { success: true, data: rows.map(mapCourse) };
    }
    return result;
  } catch {
    return networkError();
  }
}

export const lmsAPI = {
  // Org-scoped catalog: a user only sees their own org's courses.
  // Cross-org browsing stays available via getMarketplace.
  getCourses: () => fetchCourses('/lms/courses', 'पाठ्यक्रम लोड नहीं हो सके।'),

  // Cross-org public catalog (published PUBLIC courses across institutions).
  getMarketplace: () => fetchCourses('/lms/marketplace', 'पाठ्यक्रम लोड नहीं हो सके।'),

  getCourseDetails: async (courseId: string) => {
    try {
      const res = await withRefresh(`/lms/courses/${courseId}`);
      const result = await parseResult(res, 'पाठ्यक्रम विवरण लोड नहीं हुआ।');
      return result.success && result.data ? { success: true, data: mapCourse(result.data) } : result;
    } catch {
      return networkError();
    }
  },

  createCourse: async (data: Record<string, any>) => {
    try {
      const res = await withRefresh('/lms/courses', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'पाठ्यक्रम निर्माण विफल।');
    } catch {
      return networkError();
    }
  },

  deleteCourse: async (courseId: string) => {
    try {
      const res = await withRefresh(`/lms/courses/${courseId}`, { method: 'DELETE' });
      return parseResult(res, 'पाठ्यक्रम हटाने में त्रुटि।');
    } catch {
      return networkError();
    }
  },

  getEnrollments: async () => {
    try {
      const res = await withRefresh('/lms/student/enrollments');
      const result = await parseResult(res, 'नामांकन लोड नहीं हुए।');
      if (result.success) {
        const rows = result.data?.enrollments || [];
        return { success: true, data: rows.map((r: any) => mapCourse(r.course || r)) };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  enrollInCourse: async (courseId: string) => {
    try {
      const res = await withRefresh(`/lms/courses/${courseId}/enroll`, { method: 'POST' });
      return parseResult(res, 'नामांकन विफल रहा।');
    } catch {
      return networkError();
    }
  },

  getProfile: async () => {
    try {
      const res = await withRefresh('/lms/student/profile');
      const result = await parseResult(res, 'प्रोफ़ाइल लोड नहीं हुई।');
      if (result.success) return { success: true, data: mapProfile(result.data, getStoredUser()) };
      return result;
    } catch {
      return networkError();
    }
  },

  updateProfile: async (data: Record<string, any>) => {
    try {
      const res = await withRefresh('/lms/student/profile', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const result = await parseResult(res, 'प्रोफ़ाइल अद्यतन विफल।');
      return result.success && result.data
        ? { success: true, data: mapProfile(result.data, getStoredUser()) }
        : result;
    } catch {
      return networkError();
    }
  },

  updateProgress: async (data: Record<string, any>) => {
    try {
      const res = await withRefresh('/lms/student/progress', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'प्रगति अद्यतन विफल।');
    } catch {
      return networkError();
    }
  },

  getGamificationProfile: async () => {
    try {
      const res = await withRefresh('/lms/gamification/profile');
      const result = await parseResult(res, 'गमिफिकेशन प्रोफ़ाइल लोड नहीं हुई।');
      if (result.success) {
        const row = result.data || {};
        return {
          success: true,
          data: { ...mapProfile(row, getStoredUser()), tierLevel: row.tier || 'साधक' },
        };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  getLeaderboard: async (limit = 10) => {
    try {
      const res = await withRefresh('/lms/gamification/leaderboard');
      const result = await parseResult(res, 'लीडरबोर्ड लोड नहीं हुआ।');
      if (result.success) {
        const rows = (result.data?.leaderboard || []).slice(0, limit).map((r: any, i: number) => ({
          rank: Number(r.rank ?? i + 1),
          name: r.name || r.full_name || 'साधक',
          gyanPoints: Number(r.gyan_points ?? 0),
          tier: r.tier || 'साधक',
          avatar: r.avatar || '🕉️',
        }));
        return { success: true, data: rows };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  getLiveSessions: async () => {
    try {
      const res = await withRefresh('/lms/live/sessions');
      const result = await parseResult(res, 'लाइव सत्र लोड नहीं हुए।');
      if (result.success) {
        const rows = result.data?.sessions || [];
        return { success: true, data: rows.map(mapLiveSession) };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  joinSession: async (sessionId: string) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/join`, { method: 'POST' });
      return parseResult(res, 'सत्र से जुड़ने में त्रुटि।');
    } catch {
      return networkError();
    }
  },

  getSessionToken: async (sessionId: string) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/token`, { method: 'POST' });
      return parseResult(res, 'लाइवकिट टोकन प्राप्त नहीं हुआ।');
    } catch {
      return networkError();
    }
  },

  getWhiteboard: async (sessionId: string) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/whiteboard`);
      return parseResult(res, 'श्वेतपट्ट लोड नहीं हुआ।');
    } catch {
      return networkError();
    }
  },

  saveWhiteboard: async (sessionId: string, elements: any[]) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/whiteboard`, {
        method: 'PUT',
        body: JSON.stringify({ elements }),
      });
      return parseResult(res, 'श्वेतपट्ट सुरक्षित नहीं हो सका।');
    } catch {
      return networkError();
    }
  },

  raiseHand: async (sessionId: string, isHandRaised: boolean = true) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/raise-hand`, {
        method: 'POST',
        body: JSON.stringify({ isHandRaised }),
      });
      return parseResult(res, 'हाथ उठाने की सूचना दर्ज नहीं हो सकी।');
    } catch {
      return networkError();
    }
  },

  getSessionAttendees: async (sessionId: string) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/attendees`);
      return parseResult(res, 'उपस्थित छात्रों की सूची लोड नहीं हुई।');
    } catch {
      return networkError();
    }
  },

  lockWhiteboard: async (sessionId: string, isLocked: boolean) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/whiteboard/lock`, {
        method: 'POST',
        body: JSON.stringify({ isLocked }),
      });
      return parseResult(res, 'श्वेतपट्ट लॉक स्थिति नहीं बदली जा सकी।');
    } catch {
      return networkError();
    }
  },

  grantDrawPermission: async (sessionId: string, studentId: string, canDraw: boolean) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/whiteboard/grant-draw`, {
        method: 'POST',
        body: JSON.stringify({ studentId, canDraw }),
      });
      return parseResult(res, 'चित्रण अनुमति अपडेट नहीं हो सकी।');
    } catch {
      return networkError();
    }
  },

  endLiveSession: async (sessionId: string) => {
    try {
      const res = await withRefresh(`/lms/live/sessions/${sessionId}/end`, { method: 'POST' });
      return parseResult(res, 'सत्र समाप्त करने में त्रुटि।');
    } catch {
      return networkError();
    }
  },

  getDoubts: async () => {
    try {
      const res = await withRefresh('/lms/doubts');
      const result = await parseResult(res, 'शंकाएँ लोड नहीं हुईं।');
      if (result.success) {
        const rows = result.data?.doubts || [];
        return { success: true, data: rows.map(mapDoubt) };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  createDoubt: async (data: { title: string; description: string; courseTag?: string }) => {
    try {
      const res = await withRefresh('/lms/doubts', {
        method: 'POST',
        body: JSON.stringify({
          title: data.title,
          description: data.description,
          courseTag: data.courseTag || 'सामान्य',
        }),
      });
      const result = await parseResult(res, 'शंका प्रस्तुत नहीं हुई।');
      if (result.success && result.data) return { success: true, data: mapDoubt(result.data) };
      return result;
    } catch {
      return networkError();
    }
  },

  getQuizzes: async () => {
    try {
      const res = await withRefresh('/lms/quizzes');
      return parseResult(res, 'क्विज़ लोड नहीं हुए।');
    } catch {
      return networkError();
    }
  },

  submitQuizAttempt: async (quizId: string, data: Record<string, any>) => {
    try {
      const res = await withRefresh(`/lms/quizzes/${quizId}/attempt`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'उत्तर जमा नहीं हुआ।');
    } catch {
      return networkError();
    }
  },

  getNotes: async () => {
    try {
      const res = await withRefresh('/lms/notes');
      return parseResult(res, 'टिप्पणियाँ लोड नहीं हुईं।');
    } catch {
      return networkError();
    }
  },

  createNote: async (data: Record<string, any>) => {
    try {
      const res = await withRefresh('/lms/notes', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'टिप्पणी सहेजी नहीं गई।');
    } catch {
      return networkError();
    }
  },

  deleteNote: async (noteId: string) => {
    try {
      const res = await withRefresh(`/lms/notes/${noteId}`, { method: 'DELETE' });
      return parseResult(res, 'टिप्पणी हटाई नहीं गई।');
    } catch {
      return networkError();
    }
  },

  getLearningPath: async () => {
    try {
      const res = await withRefresh('/lms/learning-path');
      return parseResult(res, 'अधिगम-पथ लोड नहीं हुआ।');
    } catch {
      return networkError();
    }
  },
};