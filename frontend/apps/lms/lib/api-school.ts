// School ERP APIs — batches, attendance, timetable, grades, announcements.
// Backend: /api/v1/lms/school/* (backend/docs/lms.md)

import { withRefresh, parseResult, networkError } from './api-client';

export const schoolAPI = {
  // ---- Batches ----
  getBatches: async () => {
    try {
      const res = await withRefresh('/lms/school/batches');
      const result = await parseResult(res, 'कक्षाएँ लोड नहीं हुईं।');
      if (result.success) {
        const rows = result.data?.batches || [];
        return { success: true, data: rows.map((b: any) => ({ ...b, id: b.batch_id || b.id })) };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  createBatch: async (data: {
    name: string;
    gradeLevel: string;
    academicYear?: string;
    roomNumber?: string;
    classTeacherName?: string;
    capacity?: number;
  }) => {
    try {
      const res = await withRefresh('/lms/school/batches', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'कक्षा नहीं बन सकी।');
    } catch {
      return networkError();
    }
  },

  getBatchStudents: async (batchId: string) => {
    try {
      const res = await withRefresh(`/lms/school/batches/${batchId}/students`);
      const result = await parseResult(res, 'छात्र सूची लोड नहीं हुई।');
      if (result.success) return { success: true, data: result.data?.students || [] };
      return result;
    } catch {
      return networkError();
    }
  },

  enrollStudent: async (batchId: string, data: Record<string, any>) => {
    try {
      const res = await withRefresh(`/lms/school/batches/${batchId}/students`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'छात्र नामांकन विफल।');
    } catch {
      return networkError();
    }
  },

  // ---- Attendance ----
  recordAttendance: async (data: { batchId: string; date?: string; records: Array<{ studentId: string; status?: string; remarks?: string }> }) => {
    try {
      const res = await withRefresh('/lms/school/attendance', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'उपस्थिति दर्ज नहीं हुई।');
    } catch {
      return networkError();
    }
  },

  getMyAttendance: async () => {
    try {
      const res = await withRefresh('/lms/school/attendance/my');
      const result = await parseResult(res, 'उपस्थिति लोड नहीं हुई।');
      if (result.success) return { success: true, data: result.data };
      return result;
    } catch {
      return networkError();
    }
  },

  // ---- Timetable ----
  getTimetable: async (batchId?: string) => {
    try {
      const path = batchId ? `/lms/school/timetable?batchId=${batchId}` : '/lms/school/timetable';
      const res = await withRefresh(path);
      const result = await parseResult(res, 'समय-सारणी लोड नहीं हुई।');
      if (result.success) return { success: true, data: result.data?.slots || result.data?.routine || [] };
      return result;
    } catch {
      return networkError();
    }
  },

  createTimetableSlot: async (data: {
    batchId: string;
    subjectName: string;
    dayOfWeek: string;
    periodNumber: number;
    startTime?: string;
    endTime?: string;
    teacherName?: string;
    roomNumber?: string;
  }) => {
    try {
      const res = await withRefresh('/lms/school/timetable', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'समय-सारणी नहीं बनी।');
    } catch {
      return networkError();
    }
  },

  // ---- Grades ----
  recordGrade: async (data: {
    studentId: string;
    batchId: string;
    examName: string;
    subjectName: string;
    marksObtained: number;
    maxMarks?: number;
    gradeLetter?: string;
    teacherRemarks?: string;
  }) => {
    try {
      const res = await withRefresh('/lms/school/grades', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'अंक दर्ज नहीं हुए।');
    } catch {
      return networkError();
    }
  },

  getMyGrades: async () => {
    try {
      const res = await withRefresh('/lms/school/grades/my');
      const result = await parseResult(res, 'रिपोर्ट कार्ड लोड नहीं हुआ।');
      if (result.success) return { success: true, data: result.data };
      return result;
    } catch {
      return networkError();
    }
  },

  // ---- Announcements ----
  getAnnouncements: async () => {
    try {
      const res = await withRefresh('/lms/school/announcements');
      const result = await parseResult(res, 'सूचनाएँ लोड नहीं हुईं।');
      if (result.success) return { success: true, data: result.data?.announcements || [] };
      return result;
    } catch {
      return networkError();
    }
  },

  createAnnouncement: async (data: { title: string; content: string; batchId?: string; priority?: string }) => {
    try {
      const res = await withRefresh('/lms/school/announcements', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'सूचना प्रकाशित नहीं हुई।');
    } catch {
      return networkError();
    }
  },

  // ---- Scholar Register (दाखिल-खारिज पंजी) & Transfer Certificates ----
  getScholars: async (params?: { search?: string; class?: string; status?: string; limit?: number }) => {
    try {
      const q = new URLSearchParams();
      if (params?.search) q.set('search', params.search);
      if (params?.class) q.set('class', params.class);
      if (params?.status) q.set('status', params.status);
      if (params?.limit) q.set('limit', String(params.limit));

      const path = `/lms/school/scholars${q.toString() ? `?${q.toString()}` : ''}`;
      const res = await withRefresh(path);
      const result = await parseResult(res, 'दाखिल-खारिज पंजी लोड नहीं हुई।');
      if (result.success) return { success: true, data: result.data?.scholars || [] };
      return result;
    } catch {
      return networkError();
    }
  },

  getScholar: async (scholarId: string) => {
    try {
      const res = await withRefresh(`/lms/school/scholars/${scholarId}`);
      return parseResult(res, 'छात्र विवरण लोड नहीं हुआ।');
    } catch {
      return networkError();
    }
  },

  registerScholar: async (data: Record<string, any>) => {
    try {
      const res = await withRefresh('/lms/school/scholars', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'छात्र प्रवेश पंजीयन विफल रहा।');
    } catch {
      return networkError();
    }
  },

  updateScholar: async (scholarId: string, data: Record<string, any>) => {
    try {
      const res = await withRefresh(`/lms/school/scholars/${scholarId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'छात्र रिकॉर्ड अपडेट नहीं हो सका।');
    } catch {
      return networkError();
    }
  },

  issueTransferCertificate: async (data: {
    scholarId: string;
    reasonForLeaving: string;
    isDuesCleared?: boolean;
    conductAndCharacter?: string;
    generalRemarks?: string;
    lastClassStudied?: string;
    lastExamStatus?: string;
  }) => {
    try {
      const res = await withRefresh('/lms/school/tc', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return parseResult(res, 'स्थानांतरण प्रमाण-पत्र (TC) जारी नहीं हो सका।');
    } catch {
      return networkError();
    }
  },

  getTransferCertificate: async (tcId: string) => {
    try {
      const res = await withRefresh(`/lms/school/tc/${tcId}`);
      return parseResult(res, 'स्थानांतरण प्रमाण-पत्र लोड नहीं हुआ।');
    } catch {
      return networkError();
    }
  },
};