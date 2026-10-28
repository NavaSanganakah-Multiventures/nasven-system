/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Central LMS & Gurukul Knowledge Portal Router
 * Unites all 16-table endpoints with strict RBAC & tenant isolation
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

export const lmsRouter = new Hono();

lmsRouter.use('*', authMiddleware);

// 1. Courses & Curriculum Management
lmsRouter.get('/courses', LmsCoursesController.listCourses);
lmsRouter.get('/courses/:course_id', LmsCoursesController.getCourse);
lmsRouter.post('/courses', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createCourse);
lmsRouter.delete('/courses/:course_id', rbacMiddleware(['OWNER', 'ADMIN']), LmsCoursesController.deleteCourse);
lmsRouter.post('/courses/:course_id/modules', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createModule);
lmsRouter.post('/courses/:course_id/lessons', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsCoursesController.createLesson);
lmsRouter.post('/terminology', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsController.updateTerminology);

// 2. Student Profile, Enrollment & Progress
lmsRouter.get('/student/profile', LmsStudentController.getProfile);
lmsRouter.post('/student/profile', LmsStudentController.upsertProfile);
lmsRouter.post('/courses/:course_id/enroll', LmsStudentController.enroll);
lmsRouter.get('/student/enrollments', LmsStudentController.listEnrollments);
lmsRouter.post('/student/progress', LmsStudentController.updateProgress);

// 3. Gamification (Gyan Points, Streaks, Badges & Leaderboard)
lmsRouter.get('/gamification/profile', LmsGamificationController.getProfile);
lmsRouter.post('/gamification/award', LmsGamificationController.awardPoints);
lmsRouter.get('/gamification/leaderboard', LmsGamificationController.getLeaderboard);
lmsRouter.post('/gamification/badges', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsGamificationController.awardBadge);

// 4. Live Vedika Sessions (LiveKit WebRTC & Collaborative Whiteboard)
lmsRouter.get('/live/sessions', LmsLiveController.listSessions);
lmsRouter.get('/live/sessions/:session_id', LmsLiveController.getSession);
lmsRouter.post('/live/sessions', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLiveController.createSession);
lmsRouter.post('/live/sessions/:session_id/token', LmsLiveController.generateToken);
lmsRouter.post('/live/sessions/:session_id/join', LmsLiveController.joinSession);
lmsRouter.post('/live/sessions/:session_id/end', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLiveController.endSession);
lmsRouter.post('/live/sessions/:session_id/raise-hand', LmsLivePollsController.raiseHand);
lmsRouter.post('/live/sessions/:session_id/polls', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsLivePollsController.createPoll);
lmsRouter.post('/live/polls/:poll_id/vote', LmsLivePollsController.votePoll);

// 4b. Collaborative Vector Whiteboard (Ultra-Low-RAM)
lmsRouter.get('/live/sessions/:session_id/whiteboard', LmsWhiteboardController.getWhiteboard);
lmsRouter.put('/live/sessions/:session_id/whiteboard', LmsWhiteboardController.saveWhiteboard);
lmsRouter.patch('/live/sessions/:session_id/whiteboard/lock', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.lockWhiteboard);
lmsRouter.post('/live/sessions/:session_id/whiteboard/grant-draw', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.grantDrawPermission);
lmsRouter.post('/live/sessions/:session_id/whiteboard/clear', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsWhiteboardController.clearWhiteboard);

// 5. Doubt Solving Q&A Forum
lmsRouter.get('/doubts', LmsDoubtsController.listDoubts);
lmsRouter.get('/doubts/:doubt_id', LmsDoubtsController.getDoubt);
lmsRouter.post('/doubts', LmsDoubtsController.createDoubt);
lmsRouter.post('/doubts/:doubt_id/answers', LmsDoubtsController.answerDoubt);
lmsRouter.post('/doubts/:doubt_id/answers/:answer_id/accept', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsDoubtsController.acceptSolution);

// 6. Quizzes & Assessments
lmsRouter.get('/quizzes', LmsQuizzesController.listQuizzes);
lmsRouter.get('/quizzes/:quiz_id', LmsQuizzesController.getQuiz);
lmsRouter.post('/quizzes', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), LmsQuizzesController.createQuiz);
lmsRouter.post('/quizzes/:quiz_id/attempt', LmsQuizzesController.submitAttempt);

// 7. Student Notes & Personalized Learning Paths
lmsRouter.get('/notes', LmsNotesController.listNotes);
lmsRouter.post('/notes', LmsNotesController.createNote);
lmsRouter.delete('/notes/:note_id', LmsNotesController.deleteNote);
lmsRouter.get('/learning-path', LmsNotesController.getLearningPath);
lmsRouter.post('/learning-path', LmsNotesController.setLearningPath);
