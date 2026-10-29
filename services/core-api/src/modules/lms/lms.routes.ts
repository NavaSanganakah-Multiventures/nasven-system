/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central LMS & Gurukul Knowledge Portal Router
 * Marketplace, School ERP, Live Classes, Quizzes, Gamification & Whiteboard
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
import { LmsController } from './lms.controller';
import { LmsCoursesController } from './lms.courses.controller';
import { LmsStudentController } from './lms.student.controller';
import { LmsGamificationController } from './lms.gamification.controller';
import { LmsLiveController } from './lms.live.controller';
import { LmsDoubtsController } from './lms.doubts.controller';
import { LmsQuizzesController } from './lms.quizzes.controller';
import { LmsNotesController } from './lms.notes.controller';
import { LmsWhiteboardController } from './lms.whiteboard.controller';
import { LmsLivePollsController } from './lms.live-polls.controller';
import { LmsMarketplaceController } from './lms.marketplace.controller';
import { LmsSchoolController } from './lms.school.controller';
import { LmsAcademicsController } from './lms.academics.controller';

export const lmsRouter = new Hono();

// Global Auth Protection
lmsRouter.use('*', authMiddleware);

// 1. Marketplace & Global Student Courses
lmsRouter.get('/marketplace', LmsMarketplaceController.listMarketplaceCourses);
lmsRouter.post('/courses/:course_id/purchase', LmsMarketplaceController.purchaseCourse);
lmsRouter.get('/student/my-courses', LmsMarketplaceController.getMyCourses);

// 2. Courses & Curriculum Management
lmsRouter.get('/courses', LmsCoursesController.listCourses);
lmsRouter.get('/courses/:course_id', LmsCoursesController.getCourse);
lmsRouter.post('/courses', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createCourse);
lmsRouter.delete('/courses/:course_id', rbacMiddleware(['OWNER', 'ADMIN']), LmsCoursesController.deleteCourse);
lmsRouter.post('/courses/:course_id/modules', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createModule);
lmsRouter.post('/courses/:course_id/lessons', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createLesson);
lmsRouter.post('/terminology', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsController.updateTerminology);

// 3. School Management & Academics ERP
lmsRouter.get('/school/batches', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), LmsSchoolController.listBatches);
lmsRouter.post('/school/batches', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsSchoolController.createBatch);
lmsRouter.post('/school/batches/:batch_id/students', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsSchoolController.enrollStudentInBatch);
lmsRouter.get('/school/batches/:batch_id/students', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), LmsSchoolController.listBatchStudents);
lmsRouter.post('/school/attendance', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), LmsSchoolController.recordAttendance);
lmsRouter.get('/school/attendance/my', LmsSchoolController.getMyAttendance);
lmsRouter.post('/school/timetable', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsAcademicsController.createTimetableSlot);
lmsRouter.get('/school/timetable', LmsAcademicsController.getTimetable);
lmsRouter.post('/school/grades', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), LmsAcademicsController.recordGrade);
lmsRouter.get('/school/grades/my', LmsAcademicsController.getMyGrades);
lmsRouter.post('/school/announcements', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsAcademicsController.createAnnouncement);
lmsRouter.get('/school/announcements', LmsAcademicsController.listAnnouncements);

// 4. Student Profile, Enrollment & Progress
lmsRouter.get('/student/profile', LmsStudentController.getProfile);
lmsRouter.post('/student/profile', LmsStudentController.upsertProfile);
lmsRouter.post('/courses/:course_id/enroll', LmsStudentController.enroll);
lmsRouter.get('/student/enrollments', LmsStudentController.listEnrollments);
lmsRouter.post('/student/progress', LmsStudentController.updateProgress);

// 5. Gamification (Gyan Points, Streaks, Badges & Leaderboard)
lmsRouter.get('/gamification/profile', LmsGamificationController.getProfile);
lmsRouter.post('/gamification/award', LmsGamificationController.awardPoints);
lmsRouter.get('/gamification/leaderboard', LmsGamificationController.getLeaderboard);
lmsRouter.post('/gamification/badges', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsGamificationController.awardBadge);

// 6. Live Vedika Sessions (LiveKit WebRTC & Collaborative Whiteboard)
lmsRouter.get('/live/sessions', LmsLiveController.listSessions);
lmsRouter.get('/live/sessions/:session_id', LmsLiveController.getSession);
lmsRouter.post('/live/sessions', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLiveController.createSession);
lmsRouter.post('/live/sessions/:session_id/token', LmsLiveController.generateToken);
lmsRouter.post('/live/sessions/:session_id/join', LmsLiveController.joinSession);
lmsRouter.post('/live/sessions/:session_id/end', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLiveController.endSession);
lmsRouter.post('/live/sessions/:session_id/raise-hand', LmsLivePollsController.raiseHand);
lmsRouter.post('/live/sessions/:session_id/polls', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLivePollsController.createPoll);
lmsRouter.post('/live/polls/:poll_id/vote', LmsLivePollsController.votePoll);

// 6b. Collaborative Vector Whiteboard (Ultra-Low-RAM)
lmsRouter.get('/live/sessions/:session_id/whiteboard', LmsWhiteboardController.getWhiteboard);
lmsRouter.put('/live/sessions/:session_id/whiteboard', LmsWhiteboardController.saveWhiteboard);
lmsRouter.patch('/live/sessions/:session_id/whiteboard/lock', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.lockWhiteboard);
lmsRouter.post('/live/sessions/:session_id/whiteboard/grant-draw', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.grantDrawPermission);
lmsRouter.post('/live/sessions/:session_id/whiteboard/clear', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.clearWhiteboard);

// 7. Doubt Solving Q&A Forum
lmsRouter.get('/doubts', LmsDoubtsController.listDoubts);
lmsRouter.get('/doubts/:doubt_id', LmsDoubtsController.getDoubt);
lmsRouter.post('/doubts', LmsDoubtsController.createDoubt);
lmsRouter.post('/doubts/:doubt_id/answers', LmsDoubtsController.answerDoubt);
lmsRouter.post('/doubts/:doubt_id/answers/:answer_id/accept', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsDoubtsController.acceptSolution);

// 8. Quizzes & Assessments
lmsRouter.get('/quizzes', LmsQuizzesController.listQuizzes);
lmsRouter.get('/quizzes/:quiz_id', LmsQuizzesController.getQuiz);
lmsRouter.post('/quizzes', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsQuizzesController.createQuiz);
lmsRouter.post('/quizzes/:quiz_id/attempt', LmsQuizzesController.submitAttempt);

// 9. Student Notes & Personalized Learning Paths
lmsRouter.get('/notes', LmsNotesController.listNotes);
lmsRouter.post('/notes', LmsNotesController.createNote);
lmsRouter.delete('/notes/:note_id', LmsNotesController.deleteNote);
lmsRouter.get('/learning-path', LmsNotesController.getLearningPath);
lmsRouter.post('/learning-path', LmsNotesController.setLearningPath);
