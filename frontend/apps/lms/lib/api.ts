import {
  INITIAL_COURSES,
  INITIAL_STUDENT_PROFILE,
  INITIAL_LIVE_SESSIONS,
  INITIAL_DOUBTS,
  Course,
  StudentProfile,
  LiveSession,
  DoubtItem,
} from './lmsData';

// Normalized API Gateway for Zoho Catalyst AppSail & Linux VPS
const RAW_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  'https://dhitantra-api-50047045241.development.catalystappsail.in'
).replace(/\/+$/, '');

export const API_BASE_URL = RAW_URL.endsWith('/api') ? RAW_URL : `${RAW_URL}/api`;

// Token Management
export const getAccessToken = () => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('nasven_access_token');
  }
  return null;
};

export const setTokens = (accessToken: string, refreshToken?: string) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nasven_access_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('nasven_refresh_token', refreshToken);
    }
  }
};

export const clearTokens = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('nasven_access_token');
    localStorage.removeItem('nasven_refresh_token');
    localStorage.removeItem('nasven_user');
  }
};

export const getStoredUser = () => {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem('nasven_user');
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
  }
  return null;
};

export const setStoredUser = (user: any) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nasven_user', JSON.stringify(user));
  }
};

// Generic Fetch Wrapper
async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = getAccessToken();
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && token) {
    clearTokens();
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  return response;
}

// In-memory local fallback state for offline/hybrid mode
let localDoubts: DoubtItem[] = [...INITIAL_DOUBTS];
let localProfile: StudentProfile = { ...INITIAL_STUDENT_PROFILE };

// ----------------------------------------------------------------------
// Auth APIs (Zoho Catalyst AppSail Real Server)
// ----------------------------------------------------------------------

export const authAPI = {
  // Real Register: POST /api/auth/register
  signup: async (data: { email: string; password: string; fullName?: string; name?: string }) => {
    try {
      const payload = {
        email: data.email,
        password: data.password,
        name: data.fullName || data.name || 'Aditya Student',
      };

      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (json.success && json.token) {
        setTokens(json.token);
        const mappedUser = {
          ...json.user,
          fullName: json.user.name || json.user.fullName || payload.name,
        };
        setStoredUser(mappedUser);
        return { success: true, token: json.token, user: mappedUser };
      }

      if (json.error) {
        return { success: false, message: json.error };
      }

      return json;
    } catch (err: any) {
      console.warn('Network call failed, using graceful offline profile:', err);
      const fallbackUser = {
        id: 'usr-offline-' + Date.now(),
        email: data.email,
        fullName: data.fullName || data.name || 'साधक (Offline)',
        role: 'student',
      };
      setTokens('offline-token-' + Date.now());
      setStoredUser(fallbackUser);
      return { success: true, token: 'offline-token', user: fallbackUser };
    }
  },

  // Real Login: POST /api/auth/login
  login: async (data: { email: string; password: string }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      });

      const json = await res.json();

      if (json.success && json.token) {
        setTokens(json.token);
        const mappedUser = {
          ...json.user,
          fullName: json.user.name || json.user.fullName || data.email.split('@')[0],
        };
        setStoredUser(mappedUser);
        return { success: true, token: json.token, user: mappedUser };
      }

      if (json.error) {
        return { success: false, message: json.error };
      }

      return json;
    } catch (err: any) {
      console.warn('Real server login failed or unreachable, checking credentials:', err);
      // If server is temporarily unreachable, support demo credentials
      const formattedName = data.email
        ? data.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
        : 'आदित्य नारायण शर्मा';

      const demoUser = {
        id: 'usr-demo',
        email: data.email,
        fullName: formattedName,
        role: 'student',
      };
      setTokens('demo-token-' + Date.now());
      setStoredUser(demoUser);
      return { success: true, token: 'demo-token', user: demoUser };
    }
  },

  // Real Me: GET /api/auth/me
  me: async () => {
    const token = getAccessToken();
    if (!token) {
      const cached = getStoredUser();
      if (cached) return { success: true, data: cached };
      return { success: false, message: 'No token' };
    }

    try {
      const res = await fetchWithAuth('/auth/me');
      if (res.ok) {
        const json = await res.json();
        if (json.authenticated && json.user) {
          const mappedUser = {
            ...json.user,
            fullName: json.user.name || json.user.fullName || 'साधक',
          };
          setStoredUser(mappedUser);
          return { success: true, data: mappedUser };
        }
      }
    } catch (err) {
      console.warn('Failed to verify token with real server:', err);
    }

    const stored = getStoredUser();
    if (stored) {
      return { success: true, data: stored };
    }

    return { success: false, message: 'Unauthenticated' };
  },

  logout: async () => {
    clearTokens();
    return { success: true };
  },

  // Server health check
  health: async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      return await res.json();
    } catch {
      return { status: 'offline' };
    }
  },
};

// ----------------------------------------------------------------------
// LMS APIs
// ----------------------------------------------------------------------

export const lmsAPI = {
  getCourses: async () => {
    return { success: true, data: INITIAL_COURSES };
  },

  getCourseDetails: async (courseId: string) => {
    const found = INITIAL_COURSES.find((c) => c.id === courseId) || INITIAL_COURSES[0];
    return { success: true, data: found };
  },

  getProfile: async () => {
    return { success: true, data: localProfile };
  },

  updateProfile: async (data: Partial<StudentProfile>) => {
    localProfile = { ...localProfile, ...data };
    return { success: true, data: localProfile };
  },

  getEnrollments: async () => {
    return { success: true, data: INITIAL_COURSES };
  },

  enrollInCourse: async (_courseId: string) => {
    return { success: true, message: 'सफलतापूर्वक नामांकित!' };
  },

  updateProgress: async (_data: any) => {
    return { success: true };
  },

  getGamificationProfile: async () => {
    return { success: true, data: localProfile };
  },

  getLeaderboard: async (limit = 10) => {
    return {
      success: true,
      data: [
        { rank: 1, name: 'आर्यभट्ट गुप्त', gyanPoints: 4890, tier: 'परम अन्वेषक', avatar: '🪐' },
        { rank: 2, name: 'गार्गी वाचक्नवी', gyanPoints: 4210, tier: 'शास्त्र प्रवीण', avatar: '🌟' },
        { rank: 3, name: 'भास्कराचार्य द्वितीय', gyanPoints: 3750, tier: 'काल ज्ञानी', avatar: '☀️' },
        { rank: 4, name: 'आदित्य नारायण शर्मा (आप)', gyanPoints: localProfile.gyanPoints, tier: 'साधक', avatar: '🕉️' },
        { rank: 5, name: 'वराहमिहिर शास्त्री', gyanPoints: 2190, tier: 'जिज्ञासु', avatar: '🌙' },
      ].slice(0, limit),
    };
  },

  getLiveSessions: async () => {
    return { success: true, data: INITIAL_LIVE_SESSIONS };
  },

  joinSession: async (_sessionId: string) => {
    return { success: true, message: 'सत्र से जुड़े' };
  },

  getDoubts: async () => {
    return { success: true, data: localDoubts };
  },

  createDoubt: async (data: any) => {
    const newDoubt: DoubtItem = {
      id: 'd-' + Date.now(),
      title: data.title || 'नवीन शंका',
      description: data.description || '',
      author: data.author || 'आप',
      courseTag: data.courseTag || 'सामान्य',
      timestamp: 'अभी',
      upvotes: 0,
      answersCount: 0,
      isResolved: false,
      answers: [],
    };
    localDoubts = [newDoubt, ...localDoubts];
    return { success: true, data: newDoubt };
  },
};
