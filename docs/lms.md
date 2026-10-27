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

### 2.4 Live Vedika (LiveKit WebRTC Classrooms & Sovereign Live Sessions)

#### 1. Generate LiveKit Access Token
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/token`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:**
  ```http
  Authorization: Bearer <accessToken>
  Content-Type: application/json
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "roomName": "room_live_1729891234_abcde",
      "livekitUrl": "wss://api.nasven.com/livekit",
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "identity": "usr_998877",
      "participantName": "Acharya Pandit Dheerendra Tripathi",
      "isInstructor": true,
      "canPublish": true
    }
  }
  ```
* **Error Response (404 Not Found):**
  ```json
  {
    "success": false,
    "error": { "code": "NOT_FOUND", "message": "Session not found" }
  }
  ```

#### 2. End Live Session
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/end`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "session_id": "live_1729891234_abcde",
      "status": "completed",
      "actual_end": "2026-10-27T10:00:00.000Z"
    }
  }
  ```

---

### 2.4b Collaborative Vector Whiteboard Engine (Ultra-Low-RAM)

#### 1. Get Current Whiteboard State & Elements
* **URL:** `GET https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "title": "Vedic Mathematics & Shrimad Bhagavad Gita",
      "status": "scheduled",
      "whiteboardState": {
        "elements": [
          { "type": "path", "color": "#FF5722", "width": 3, "points": [[10, 20], [15, 25]] }
        ],
        "isLocked": true,
        "version": 1
      },
      "isLocked": true,
      "updatedAt": "2026-10-27T09:55:00.000Z",
      "snapshotUrl": null
    }
  }
  ```

#### 2. Save Whiteboard Vector State
* **URL:** `PUT https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard`
* **RBAC:** Instructors or Approved Students (`can_draw = true`)
* **Headers:**
  ```http
  Authorization: Bearer <accessToken>
  Content-Type: application/json
  ```
* **Request Body:**
  ```json
  {
    "elements": [
      {
        "id": "elem_1",
        "type": "path",
        "color": "#1E88E5",
        "strokeWidth": 2,
        "points": [[100, 200], [105, 205], [110, 210]]
      }
    ],
    "isLocked": true
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "elementCount": 1,
      "version": 2,
      "updatedAt": "2026-10-27T09:55:30.000Z"
    }
  }
  ```
* **Error Response (403 Forbidden - When student lacks permission):**
  ```json
  {
    "success": false,
    "error": { "code": "FORBIDDEN", "message": "Whiteboard is currently locked for students" }
  }
  ```

#### 3. Lock / Unlock Whiteboard for Students
* **URL:** `PATCH https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/lock`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  ```json
  { "isLocked": true }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": { "sessionId": "live_1729891234_abcde", "isLocked": true }
  }
  ```

#### 4. Grant Student Drawing Permission
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/grant-draw`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  ```json
  {
    "studentId": "usr_student_12345",
    "canDraw": true
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "studentId": "usr_student_12345",
      "canDraw": true
    }
  }
  ```

#### 5. Clear Whiteboard
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/clear`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": { "sessionId": "live_1729891234_abcde", "cleared": true }
  }
  ```

### 2.5 Doubt Solving & Quizzes
* `GET /api/v1/lms/doubts` - List doubts.
* `POST /api/v1/lms/doubts` - Ask a question/doubt.
* `POST /api/v1/lms/doubts/:doubt_id/answers` - Answer a doubt.
* `POST /api/v1/lms/doubts/:doubt_id/answers/:answer_id/accept` - Mark answer as accepted.
* `GET /api/v1/lms/quizzes` - List quizzes.
* `POST /api/v1/lms/quizzes` - Create quiz with questions.
* `POST /api/v1/lms/quizzes/:quiz_id/attempt` - Submit attempt with automatic scoring & XP.
