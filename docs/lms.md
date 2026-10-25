# Nasven LMS & Gurukul Knowledge Portal Architecture

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** 16 Relational Tables on PostgreSQL 17 | Zero Vendor Lock-in | WebRTC Live Classrooms

---

## 1. Complete Table Architecture (16 Tables)
1. **`lms_student_profiles`**: Extended profile, preferred language (`hi`, `en`, `sa`), exam goals, timezone.
2. **`lms_courses`**: Course master with syllabus, instructors, categories, difficulty, hours, and ratings.
3. **`lms_course_modules`**: Ordered course chapters and estimated minutes.
4. **`lms_course_lessons`**: Video, audio, article markdown, quizzes, free preview flags.
5. **`lms_enrollments`**: Student enrollment, completion percentages, certificates.
6. **`lms_lesson_progress`**: Playback seconds, completion timestamp, last position.
7. **`lms_gamification_profiles`**: Gyan points (XP), daily streak, tiers (`जिज्ञासु`, `साधक`, `विद्वान`).
8. **`lms_gamification_logs`**: XP audit trail with reason codes (`LESSON_COMPLETE`, `QUIZ_ACE`).
9. **`lms_student_badges`**: Badges (`PRATHAM_DIKSHA`, `SURYA_SADHAK`, etc.) with tiers.
10. **`lms_live_sessions`**: Live Vedika WebRTC & Cloudflare Calls sessions with status.
11. **`lms_live_attendees`**: Real-time attendance, duration, hand-raise status.
12. **`lms_live_polls` & `lms_live_poll_votes`**: Real-time classroom polling and voting.
13. **`lms_doubts` & `lms_doubt_answers`**: Doubt Q&A forum with upvotes and accepted solutions.
14. **`lms_quizzes`, `lms_quiz_questions`, `lms_quiz_attempts`**: Automated assessment and scoring.
15. **`lms_student_notes`**: Pinned markdown self-study notes.
16. **`lms_learning_paths`**: Personalized learning paths with AI feedback summaries.

---

## 2. API Endpoints Reference

### 2.1 Courses & Curriculum
* `GET /api/v1/lms/courses` - List courses (filters: `category`, `published`).
* `GET /api/v1/lms/courses/:course_id` - Get course details with full module and lesson tree.
* `POST /api/v1/lms/courses` - Create course (`OWNER`, `ADMIN`, `INSTRUCTOR`).
* `POST /api/v1/lms/courses/:course_id/modules` - Add chapter/module.
* `POST /api/v1/lms/courses/:course_id/lessons` - Add video/article lesson.
* `DELETE /api/v1/lms/courses/:course_id` - Delete course with cascade.

### 2.2 Student & Progress Tracking
* `GET /api/v1/lms/student/profile` - Get student profile.
* `POST /api/v1/lms/student/profile` - Upsert student profile.
* `POST /api/v1/lms/courses/:course_id/enroll` - Enroll in course.
* `GET /api/v1/lms/student/enrollments` - List my enrolled courses.
* `POST /api/v1/lms/student/progress` - Save video playback position & completion status.

### 2.3 Gamification Engine (Gyan Points & Tapasya)
* `GET /api/v1/lms/gamification/profile` - Get XP, streak, tier title, and badges.
* `POST /api/v1/lms/gamification/award` - Award points (recalculates tier and streak).
* `GET /api/v1/lms/gamification/leaderboard` - Top students in organization.
* `POST /api/v1/lms/gamification/badges` - Award badge to student.

### 2.4 Live Vedika (WebRTC Classrooms)
* `GET /api/v1/lms/live/sessions` - List live classes.
* `POST /api/v1/lms/live/sessions` - Schedule new live class.
* `POST /api/v1/lms/live/sessions/:session_id/join` - Join class & record attendance.
* `POST /api/v1/lms/live/sessions/:session_id/raise-hand` - Toggle hand raise.
* `POST /api/v1/lms/live/sessions/:session_id/polls` - Create live poll.
* `POST /api/v1/lms/live/polls/:poll_id/vote` - Submit vote on poll.

### 2.5 Doubt Solving & Quizzes
* `GET /api/v1/lms/doubts` - List doubts.
* `POST /api/v1/lms/doubts` - Ask a question/doubt.
* `POST /api/v1/lms/doubts/:doubt_id/answers` - Answer a doubt.
* `POST /api/v1/lms/doubts/:doubt_id/answers/:answer_id/accept` - Mark answer as accepted.
* `GET /api/v1/lms/quizzes` - List quizzes.
* `POST /api/v1/lms/quizzes` - Create quiz with questions.
* `POST /api/v1/lms/quizzes/:quiz_id/attempt` - Submit attempt with automatic scoring & XP.
