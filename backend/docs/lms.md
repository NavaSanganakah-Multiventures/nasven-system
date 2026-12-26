---
title: "Archived: Legacy LMS & Gurukul Suite"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/lms` backend module (courses, Gurukul/School ERP, scholar register, TC engine, live classroom/whiteboard, quizzes, doubts, notes) was decommissioned under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Retained strictly as historical API/schema reference after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.

# Nasven LMS & Gurukul Suite API Specification

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** 100% In-House Dedicated Linux VPS Engine  
**Live Production Gateway:** `https://api.nasven.com/api/v1/lms`  
**WebRTC Signaling Gateway:** `wss://api.nasven.com/livekit`  

---

## 1. Global Authentication & Header Protocol

All LMS API endpoints (except public health checks) require a valid stateless JWT Access Token issued via the central in-house Authentication engine.

### How to Obtain Token:
* **Endpoint:** `POST https://api.nasven.com/api/v1/auth/login`
* **Request Body:**
  ```json
  {
    "email": "user@navasanganakah.com",
    "password": "YourStrongPassword@2026"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "user": { "userId": "usr_123", "email": "user@navasanganakah.com", "role": "OWNER" },
      "tokens": { "accessToken": "eyJhbGciOiJIUzI1Ni...", "refreshToken": "..." }
    }
  }
  ```

### Standard Request Headers:
```http
Authorization: Bearer <accessToken>
Content-Type: application/json
```

---

## 2. Live Vedika & LiveKit WebRTC (Live Classrooms)

### 2.1 List Live Sessions
* **URL:** `GET https://api.nasven.com/api/v1/lms/live/sessions`
* **Method:** `GET`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Query Parameters:**
  - `status` (Optional, string): Filter by session status (`scheduled`, `live`, `completed`).
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "total": 1,
      "sessions": [
        {
          "session_id": "live_1729891234_abcde",
          "title": "Live Shastra Shastrarth & Whiteboard Workshop",
          "topic_description": "Detailed analysis of Vedic Sutras",
          "instructor_name": "Acharya Pandit Dheerendra Tripathi",
          "scheduled_start": "2026-10-27T11:00:00.000Z",
          "scheduled_end": "2026-10-27T12:30:00.000Z",
          "status": "scheduled",
          "webrtc_room_id": "room_live_1729891234_abcde",
          "is_chat_enabled": true
        }
      ]
    }
  }
  ```

### 2.2 Create Live Classroom Session
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:**
  - `Authorization: Bearer <accessToken>` (Required)
  - `Content-Type: application/json` (Required)
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `title` | string | **Required** | Title of the live class |
  | `instructorName` | string | **Required** | Name of the guru/instructor |
  | `scheduledStart` | string (ISO-8601) | **Required** | Scheduled start date & time |
  | `scheduledEnd` | string (ISO-8601) | **Required** | Scheduled end date & time |
  | `courseId` | string | Optional | Associated course ID |
  | `topicDescription`| string | Optional | Detailed agenda or syllabus |
  | `webrtcRoomId` | string | Optional | Custom LiveKit room ID (auto-generated if omitted) |
  | `isChatEnabled` | boolean | Optional | Enable student chat (default: `true`) |
  | `isInteractiveDoubtAllowed` | boolean | Optional | Allow live doubt raise (default: `true`) |

* **Example Payload:**
  ```json
  {
    "title": "Vedic Mathematics & Computational Algorithms",
    "instructorName": "Acharya Pandit Dheerendra Tripathi",
    "scheduledStart": "2026-10-27T11:00:00.000Z",
    "scheduledEnd": "2026-10-27T12:30:00.000Z",
    "topicDescription": "Exploring the 16 Sutras of Vedic Mathematics",
    "isChatEnabled": true
  }
  ```
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "session_id": "live_1729891234_abcde",
      "org_id": "org_nasven_1",
      "title": "Vedic Mathematics & Computational Algorithms",
      "instructor_name": "Acharya Pandit Dheerendra Tripathi",
      "status": "scheduled",
      "webrtc_room_id": "room_live_1729891234_abcde",
      "created_at": "2026-10-27T10:30:00.000Z"
    }
  }
  ```
* **Error Response (400 Bad Request):**
  ```json
  {
    "success": false,
    "error": { "code": "INVALID_INPUT", "message": "title, instructorName, scheduledStart, scheduledEnd required" }
  }
  ```

### 2.3 Generate LiveKit Access Token
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/token`
* **Method:** `POST`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Path Parameters:**
  - `session_id` (string, Required): The target live session ID.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "roomName": "room_live_1729891234_abcde",
      "livekitUrl": "wss://api.nasven.com/livekit",
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "identity": "usr_108",
      "participantName": "Acharya Pandit Dheerendra Tripathi",
      "isInstructor": true,
      "canPublish": true
    }
  }
  ```

### 2.4 Join Live Session Attendance
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/join`
* **Method:** `POST`
* **RBAC:** Authenticated (`STUDENT`, `OWNER`, `ADMIN`)
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "attendance_id": "att_1729891234_xyz",
      "session_id": "live_1729891234_abcde",
      "student_id": "usr_student_001",
      "joined_at": "2026-10-27T11:02:15.000Z"
    }
  }
  ```

### 2.5 Raise Hand in Live Class
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/raise-hand`
* **Method:** `POST`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `isHandRaised` | boolean | **Required** | `true` to raise hand, `false` to lower hand |
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "session_id": "live_1729891234_abcde",
      "student_id": "usr_student_001",
      "is_hand_raised": true,
      "hand_raised_at": "2026-10-27T11:15:00.000Z"
    }
  }
  ```

### 2.6 End Live Session
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/end`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "session_id": "live_1729891234_abcde",
      "status": "completed",
      "actual_end": "2026-10-27T12:30:00.000Z"
    }
  }
  ```

### 2.7 List Session Attendees & Hand-Raise Queue
* **URL:** `GET https://api.nasven.com/api/v1/lms/live/sessions/:session_id/attendees`
* **Method:** `GET`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "total": 1,
      "handRaisedCount": 1,
      "attendees": [
        {
          "attendance_id": "att_1729891234_xyz",
          "session_id": "live_1729891234_abcde",
          "student_id": "usr_student_001",
          "student_name": "Aditya Narayan Sharma",
          "student_email": "student@nasven.com",
          "is_hand_raised": true,
          "hand_raised_at": "2026-10-27T11:15:00.000Z",
          "can_draw": false,
          "joined_at": "2026-10-27T11:02:15.000Z",
          "left_at": null
        }
      ]
    }
  }
  ```

---

## 3. Collaborative Vector Whiteboard (Ultra-Low-RAM)

### 3.1 Get Current Whiteboard State
* **URL:** `GET https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard`
* **Method:** `GET`
* **RBAC:** Authenticated (`OWNER`, `ADMIN`, `MANAGER`, `STUDENT`)
* **Headers:** `Authorization: Bearer <accessToken>` (Required)
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "title": "Vedic Mathematics & Computational Algorithms",
      "status": "scheduled",
      "whiteboardState": {
        "elements": [
          { "type": "path", "color": "#FF5722", "strokeWidth": 3, "points": [[100, 200], [105, 205]] },
          { "type": "text", "text": "ॐ श्री गुरुभ्यो नमः", "x": 200, "y": 300, "fontSize": 24 }
        ],
        "isLocked": true,
        "version": 1
      },
      "isLocked": true,
      "updatedAt": "2026-10-27T10:35:00.000Z"
    }
  }
  ```

### 3.2 Save/Broadcast Whiteboard Vector Elements
* **URL:** `PUT https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard`
* **Method:** `PUT`
* **RBAC:** Instructors or Approved Students (`can_draw = true`)
* **Headers:**
  - `Authorization: Bearer <accessToken>` (Required)
  - `Content-Type: application/json` (Required)
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `elements` | array | **Required** | Array of vector shapes (path, rect, circle, text, eraser) |
  | `isLocked` | boolean | Optional | Lock board for general students (default: `true`) |
* **Example Payload:**
  ```json
  {
    "elements": [
      {
        "id": "stroke_001",
        "tool": "pen",
        "color": "#1E88E5",
        "strokeWidth": 2,
        "points": [[50, 100], [55, 105], [60, 110]]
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
      "updatedAt": "2026-10-27T10:36:15.000Z"
    }
  }
  ```
* **Error Response (403 Forbidden - When student lacks draw permission):**
  ```json
  {
    "success": false,
    "error": { "code": "FORBIDDEN", "message": "Whiteboard is currently locked for students" }
  }
  ```

### 3.3 Lock / Unlock Whiteboard for Students
* **URL:** `PATCH https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/lock`
* **Method:** `PATCH`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `isLocked` | boolean | **Required** | `true` to make read-only for students, `false` to open drawing |
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": { "sessionId": "live_1729891234_abcde", "isLocked": true }
  }
  ```

### 3.4 Grant Draw Permission to Specific Student
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/grant-draw`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `studentId` | string | **Required** | The target student's userId |
  | `canDraw` | boolean | **Required** | `true` to allow drawing, `false` to revoke |
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "sessionId": "live_1729891234_abcde",
      "studentId": "usr_student_001",
      "canDraw": true
    }
  }
  ```

### 3.5 Clear Whiteboard
* **URL:** `POST https://api.nasven.com/api/v1/lms/live/sessions/:session_id/whiteboard/clear`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": { "sessionId": "live_1729891234_abcde", "cleared": true }
  }
  ```

---

## 4. Courses & Curriculum Management

### 4.1 List Courses (Org-Scoped)
* **URL:** `GET https://api.nasven.com/api/v1/lms/courses`
* **Method:** `GET`
* **RBAC:** Authenticated
* **Tenant Isolation:** Returns ONLY the courses belonging to the caller's organization (`org_id` from the JWT or `x-org-id` header). Cross-org browsing is available via `GET /lms/marketplace`.
* **Query Parameters:**
  - `category` (Optional, string): Filter by course category.
  - `status` (Optional, string): Filter by status (`PUBLISHED`, `DRAFT`).
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "total": 1,
      "courses": [
        {
          "course_id": "course_12345",
          "title": "Vedic Mathematics & Computational Algorithms",
          "slug": "vedic-mathematics-algorithms",
          "category": "VEDIC_SCIENCE",
          "status": "PUBLISHED"
        }
      ]
    }
  }
  ```

### 4.2 Create Course
* **URL:** `POST https://api.nasven.com/api/v1/lms/courses`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `title` | string | **Required** | Course title |
  | `description` | string | Optional | Course overview |
  | `category` | string | Optional | Category (default: `GENERAL`) |
  | `difficulty` | string | Optional | `BEGINNER`, `INTERMEDIATE`, `ADVANCED` |
  | `estimatedHours` | number | Optional | Total duration in hours |
  | `thumbnailUrl` | string | Optional | URL to public course banner |
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "course_id": "course_12345",
      "title": "Vedic Mathematics & Computational Algorithms",
      "slug": "vedic-mathematics-computational-algorithms",
      "status": "PUBLISHED"
    }
  }
  ```

### 4.3 Add Curriculum Module (Chapter)
* **URL:** `POST https://api.nasven.com/api/v1/lms/courses/:course_id/modules`
* **Method:** `POST`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `title` | string | **Required** | Module/chapter title |
  | `description` | string | Optional | Chapter outline |
  | `orderIndex` | number | Optional | Sort order (default: 1) |
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "module_id": "mod_123",
      "course_id": "course_12345",
      "title": "Sutra 1: Ekadhikena Purvena",
      "order_index": 1
    }
  }
  ```

---

## 5. Student Enrollment & Gamification (Gyan XP)

### 5.1 Enroll in Course
* **URL:** `POST https://api.nasven.com/api/v1/lms/courses/:course_id/enroll`
* **Method:** `POST`
* **RBAC:** Authenticated Student
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "enrollment_id": "enr_123",
      "course_id": "course_12345",
      "student_id": "usr_student_001",
      "progress_percentage": 0,
      "status": "ACTIVE"
    }
  }
  ```

### 5.2 Get Gamification Profile (Gyan Points, Streak & Badges)
* **URL:** `GET https://api.nasven.com/api/v1/lms/gamification/profile`
* **Method:** `GET`
* **RBAC:** Authenticated
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "student_id": "usr_student_001",
      "gyan_points": 350,
      "current_streak_days": 7,
      "tier_title": "जिज्ञासु (Seeker)",
      "unlocked_badges_count": 2
    }
  }
  ```

### 5.3 Award Gyan XP Points
* **URL:** `POST https://api.nasven.com/api/v1/lms/gamification/award`
* **Method:** `POST`
* **RBAC:** Authenticated / System
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `points` | number | **Required** | XP delta to award (e.g. 50) |
  | `reason` | string | **Required** | Reason code (e.g. `LIVE_CLASS_ATTENDANCE`) |
  | `referenceId` | string | Optional | Related session or quiz ID |
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "gyan_points": 400,
      "awarded": 50,
      "reason": "LIVE_CLASS_ATTENDANCE"
    }
  }
  ```

### 5.4 Organization Leaderboard
* **URL:** `GET https://api.nasven.com/api/v1/lms/gamification/leaderboard`
* **Method:** `GET`
* **RBAC:** Authenticated
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "leaderboard": [
        { "rank": 1, "student_id": "usr_student_001", "full_name": "Eklavya", "gyan_points": 400 }
      ]
    }
  }
  ```

---

## 6. Doubts Q&A Forum, Notes & Quizzes

### 6.1 Create Doubt Question
* **URL:** `POST https://api.nasven.com/api/v1/lms/doubts`
* **Method:** `POST`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `title` | string | **Required** | Question summary |
  | `description` | string | **Required** | Detailed query or code |
  | `courseId` | string | Optional | Linked course ID |
  | `lessonId` | string | Optional | Linked lesson ID |
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": { "doubt_id": "dbt_123", "title": "...", "status": "open" }
  }
  ```

### 6.2 Create Self-Study Note
* **URL:** `POST https://api.nasven.com/api/v1/lms/notes`
* **Method:** `POST`
* **Request Body:**
  | Field | Type | Requirement | Description |
  | :--- | :--- | :--- | :--- |
  | `title` | string | **Required** | Note title |
  | `contentMarkdown` | string | **Required** | Note body in Markdown format |
  | `courseId` | string | Optional | Linked course ID |
  | `colorLabel` | string | Optional | Color label (default: `amber`) |
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "data": { "note_id": "nt_123", "title": "Revision Notes", "color_label": "amber" }
  }
  ```


---

## 7. Marketplace, Course Visibility & Purchasing

### 7.1 Global Public Marketplace Catalog
* **URL:** `GET https://api.nasven.com/api/v1/lms/marketplace`
* **Method:** `GET`
* **Access:** Authenticated / Public
* **Query Parameters:**
  - `q` (string, optional): Search keyword (title, instructor, description).
  - `category` (string, optional): e.g. `vedic_science`, `technology`.
  - `difficulty` (string, optional): `beginner`, `intermediate`, `advanced`, `all_levels`.
  - `free` (boolean, optional): `true` for free courses, `false` for paid.
  - `limit` (integer, default: 20): Items per page.
  - `offset` (integer, default: 0): Pagination offset.
* **Visibility Rule:** Returns only courses where `is_published = TRUE AND visibility = 'PUBLIC'` across all organizations.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "total": 1,
      "courses": [
        {
          "course_id": "CRS-1001",
          "title": "Nasven Enterprise System Architecture Masterclass",
          "instructor_name": "Acharya Pandit Dheerendra Tripathi",
          "institution_name": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
          "visibility": "PUBLIC",
          "price": "4999.00",
          "discount_price": "2499.00",
          "currency": "INR",
          "is_free": false
        }
      ],
      "pagination": { "limit": 20, "offset": 0 }
    }
  }
  ```

### 7.2 Purchase / Enroll in Course
* **URL:** `POST https://api.nasven.com/api/v1/lms/courses/:course_id/purchase`
* **Method:** `POST`
* **RBAC:** Authenticated (`STUDENT`, `MEMBER`, `OWNER`, `ADMIN`)
* **Headers:** `Authorization: Bearer <accessToken>`
* **Visibility Security:** If course is `PRIVATE`, only students enrolled in that specific institution are permitted (`403 Forbidden` for outsiders).
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "Course purchased and enrolled successfully",
    "data": {
      "enrollment": {
        "enrollment_id": "enr_1729891234_xyz",
        "student_id": "usr_student_001",
        "course_id": "CRS-1001",
        "status": "active",
        "completion_percentage": "0.00"
      },
      "invoice": {
        "id": "inv_1729891234_abc",
        "invoice_number": "INV-891234",
        "total_amount": "2499.00",
        "status": "PAID"
      },
      "courseTitle": "Nasven Enterprise System Architecture Masterclass",
      "isFree": false
    }
  }
  ```

### 7.3 Global Student "My Courses" (Cross-Institution Unified Dashboard)
* **URL:** `GET https://api.nasven.com/api/v1/lms/student/my-courses`
* **Method:** `GET`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Description:** Returns all courses the student has enrolled in or purchased across ANY organization/school on the platform.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "total": 1,
      "courses": [
        {
          "enrollment_id": "enr_1729891234_xyz",
          "course_id": "CRS-1001",
          "course_title": "Nasven Enterprise System Architecture Masterclass",
          "institution_name": "NAVASANGANAKAH MULTIVENTURES",
          "completion_percentage": "25.00",
          "status": "active"
        }
      ]
    }
  }
  ```

---

## 8. School Management & Academics ERP

### 8.1 Classes / Batches Management
* **List Batches:** `GET https://api.nasven.com/api/v1/lms/school/batches`
* **Create Batch:** `POST https://api.nasven.com/api/v1/lms/school/batches`
  ```json
  {
    "name": "Class 10-A (Shastri)",
    "gradeLevel": "Grade 10",
    "academicYear": "2026-2027",
    "roomNumber": "Hall-101",
    "classTeacherName": "Acharya Dheerendra Tripathi",
    "capacity": 40
  }
  ```
* **Enroll Student in Batch with Roll Number:** `POST https://api.nasven.com/api/v1/lms/school/batches/:batch_id/students`
  ```json
  {
    "studentId": "00000000-0000-0000-0000-000000000103",
    "rollNumber": "2026-042",
    "admissionNumber": "ADM-108",
    "guardianName": "Ramesh Sharma",
    "guardianPhone": "+919876543210",
    "guardianEmail": "parent@example.com",
    "dateOfBirth": "2010-05-15",
    "bloodGroup": "B+",
    "address": "Biaora, Rajgarh, MP"
  }
  ```
* **List Batch Students:** `GET https://api.nasven.com/api/v1/lms/school/batches/:batch_id/students`

### 8.2 Daily Attendance Management
* **Mark Daily Attendance (Teacher/Admin):** `POST https://api.nasven.com/api/v1/lms/school/attendance`
  ```json
  {
    "batchId": "bat_1729891234_abc",
    "date": "2026-10-28",
    "records": [
      { "studentId": "00000000-0000-0000-0000-000000000103", "status": "PRESENT" }
    ]
  }
  ```
* **Student My Attendance & Percentage:** `GET https://api.nasven.com/api/v1/lms/school/attendance/my`
  ```json
  {
    "success": true,
    "data": {
      "attendancePercentage": 96.5,
      "totalDays": 60,
      "presentDays": 58,
      "history": [
        { "attendance_date": "2026-10-28", "status": "PRESENT", "batch_name": "Class 10-A" }
      ]
    }
  }
  ```

### 8.3 Class Timetable & Period Schedule
* **Create Timetable Slot (Teacher/Admin):** `POST https://api.nasven.com/api/v1/lms/school/timetable`
  ```json
  {
    "batchId": "bat_1729891234_abc",
    "dayOfWeek": "MONDAY",
    "periodNumber": 1,
    "startTime": "09:00",
    "endTime": "09:45",
    "subjectName": "Vedic Mathematics",
    "teacherName": "Acharya Pandit Dheerendra Tripathi",
    "roomNumber": "101"
  }
  ```
* **Get Timetable:** `GET https://api.nasven.com/api/v1/lms/school/timetable?day=MONDAY`

### 8.4 Report Cards & Exam Grades
* **Record Exam Grade (Teacher/Admin):** `POST https://api.nasven.com/api/v1/lms/school/grades`
  ```json
  {
    "studentId": "00000000-0000-0000-0000-000000000103",
    "batchId": "bat_1729891234_abc",
    "examName": "Mid-Term Examination 2026",
    "subjectName": "Vedic Mathematics",
    "maxMarks": 100,
    "marksObtained": 95,
    "gradeLetter": "A+",
    "teacherRemarks": "Outstanding algorithmic derivation"
  }
  ```
* **Student Report Card:** `GET https://api.nasven.com/api/v1/lms/school/grades/my`

### 8.5 School Notice Board & Announcements
* **Publish Announcement (Admin):** `POST https://api.nasven.com/api/v1/lms/school/announcements`
  ```json
  {
    "title": "Diwali Vacation Announcement",
    "content": "The school will remain closed from Nov 1 to Nov 5 for Deepawali.",
    "priority": "HIGH"
  }
  ```
* **List Announcements:** `GET https://api.nasven.com/api/v1/lms/school/announcements`


---

## 9. School Scholar Register (दाखिल-खारिज पंजी) & Transfer Certificate (TC) Engine

Compliant with CBSE, State Education Boards (MP Board / UP Board), and UDISE+ Standards.

### 9.1 Register Scholar into Statutory Registry (`POST /api/v1/lms/school/scholars`)
* **URL:** `POST https://api.nasven.com/api/v1/lms/school/scholars`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "firstName": "Devendra",
  "lastName": "Shukla",
  "fatherName": "Pt. Ramsevak Shukla",
  "fatherOccupation": "Adhyapak / Vedic Scholar",
  "motherName": "Smt. Shanti Devi",
  "motherOccupation": "Homemaker",
  "dateOfBirth": "2010-06-15",
  "dobInWords": "Fifteen June Two Thousand Ten",
  "gender": "MALE",
  "category": "GENERAL",
  "religion": "Hindu",
  "nationality": "Indian",
  "admissionClass": "Class 9",
  "currentClass": "Class 9",
  "udisePenNumber": "PEN20260987654",
  "samagraId": "109876543",
  "familyId": "87654321",
  "aadharNumber": "432187650987",
  "contactPhone": "+919876511223",
  "localAddress": "Ward No 2, Gindorhat, Biaora, Rajgarh, MP",
  "permanentAddress": "Ward No 2, Gindorhat, Biaora, Rajgarh, MP"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "scholar_id": "sch_1793240001_abc",
    "scholar_number": "SR-2026-0001",
    "first_name": "Devendra",
    "last_name": "Shukla",
    "father_name": "Pt. Ramsevak Shukla",
    "status": "STUDYING",
    "udise_pen_number": "PEN20260987654",
    "samagra_id": "109876543"
  }
}
```

### 9.2 Search & List Scholars (`GET /api/v1/lms/school/scholars`)
* **URL:** `GET https://api.nasven.com/api/v1/lms/school/scholars?search=Devendra&class=Class 9&status=STUDYING`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 1,
    "scholars": [
      {
        "scholar_id": "sch_1793240001_abc",
        "scholar_number": "SR-2026-0001",
        "first_name": "Devendra",
        "last_name": "Shukla",
        "father_name": "Pt. Ramsevak Shukla",
        "current_class": "Class 9",
        "status": "STUDYING"
      }
    ]
  }
}
```

### 9.3 Get Complete Scholar Dossier (`GET /api/v1/lms/school/scholars/:scholar_id`)
* **URL:** `GET https://api.nasven.com/api/v1/lms/school/scholars/:scholar_id`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):** Returns full student admission details, guardian information, statutory national/state IDs, along with any issued Transfer Certificate or character certificates.

### 9.4 Issue Official Transfer Certificate (TC) (`POST /api/v1/lms/school/tc`)
* **URL:** `POST https://api.nasven.com/api/v1/lms/school/tc`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Financial Dues Check:** `isDuesCleared` must be `true`. If `false`, returns `400 Bad Request (DUES_PENDING)`.
* **Request Body:**
```json
{
  "scholarId": "sch_1793240001_abc",
  "reasonForLeaving": "Admitted to Higher Gurukul Research Academy",
  "lastClassStudied": "Class 10",
  "lastExamStatus": "PASSED",
  "isDuesCleared": true,
  "totalWorkingDays": 220,
  "totalPresentDays": 215,
  "conductAndCharacter": "Exemplary",
  "generalRemarks": "Passed with First Class Honours in Vedic Mathematics and Shastras"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Transfer Certificate generated and recorded successfully",
  "data": {
    "tc_id": "tc_1793240002_xyz",
    "tc_number": "TC/2026/0001",
    "scholar_id": "sch_1793240001_abc",
    "status": "ISSUED",
    "verification_hash": "a1b2c3d4e5f6...",
    "verificationUrl": "https://api.nasven.com/api/v1/lms/school/tc/verify/TC%2F2026%2F0001"
  }
}
```
* **Auto Status Transition:** Scholar status in `lms_scholar_register` is automatically updated to `TC_ISSUED` and active batch enrollments are marked inactive.

### 9.5 Public Anti-Fraud QR Verification (`GET /api/v1/lms/school/tc/verify/:tc_number`)
* **URL:** `GET https://api.nasven.com/api/v1/lms/school/tc/verify/:tc_number`
* **Authentication:** **None (Public Endpoint for external verification)**
* **Success Response (HTTP 200 OK):**
```json
{
  "success": true,
  "valid": true,
  "data": {
    "tc_number": "TC/2026/0001",
    "school_name": "NAVASANGANAKAH GURUKUL",
    "first_name": "Devendra",
    "last_name": "Shukla",
    "father_name": "Pt. Ramsevak Shukla",
    "date_of_leaving": "2026-10-29",
    "status": "ISSUED",
    "verification_hash": "a1b2c3d4e5f6..."
  }
}
```

### 9.6 Issue Institutional Certificate (`POST /api/v1/lms/school/certificates`)
* **URL:** `POST https://api.nasven.com/api/v1/lms/school/certificates`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "scholarId": "sch_1793240001_abc",
  "certificateType": "CHARACTER",
  "purpose": "State Sanskrit Board Olympiad Entry"
}
```
* **Success Response (HTTP 201 Created):**
```json
{
  "success": true,
  "data": {
    "certificate_id": "cert_1793240003_ghi",
    "certificate_type": "CHARACTER",
    "certificate_number": "CERT/CHARACTER/240003",
    "verification_hash": "c7d8e9f0..."
  }
}
```


---

## 10. Universal Subscriptions & LMS Entitlements

The LMS module integrates seamlessly with the Nasven Universal Subscription Engine.
Features such as `school_scholar_register`, `school_tc_engine`, and `custom_smtp_server` are dynamically feature-gated.

### 10.1 Check Active Organization Entitlements
* **URL:** `GET https://api.nasven.com/api/v1/subscriptions/my-entitlements`
* **RBAC:** `OWNER`, `ADMIN`, `MANAGER`, `MEMBER`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (HTTP 200 OK):** Returns active plan, `effectiveFeatures`, and `quotas`.

### 10.2 Upgrade / Subscribe to Enterprise LMS
* **URL:** `POST https://api.nasven.com/api/v1/subscriptions/subscribe`
* **RBAC:** `OWNER`, `ADMIN`
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "planId": "plan_lms_school_enterprise",
  "billingCycle": "YEARLY"
}
```
* **Success Response (HTTP 201 Created):** Activates enterprise features and sends automated confirmation email.

---

## 11. Dual-Zone School Custom SMTP Configuration

Institutions on Enterprise plans can route student communications, report cards, and TC issuances through their own institutional mail servers.

### 11.1 Save Custom SMTP Settings
* **URL:** `POST https://api.nasven.com/api/v1/settings/smtp`
* **RBAC:** `OWNER`, `ADMIN` (Requires `custom_smtp_server` feature)
* **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
* **Request Body:**
```json
{
  "smtpHost": "smtp.myschool.edu",
  "smtpPort": 587,
  "smtpSecure": false,
  "smtpUser": "admissions@myschool.edu",
  "smtpPass": "SchoolSecretPass@2026",
  "fromEmail": "admissions@myschool.edu",
  "fromName": "Shri Sharda Gurukul Admissions"
}
```
* **Success Response (HTTP 201 Created):** Encrypts password using AES-256-GCM and stores credentials securely.

### 11.2 Send Test Diagnostic Email
* **URL:** `POST https://api.nasven.com/api/v1/settings/smtp/test`
* **RBAC:** `OWNER`, `ADMIN`
* **Request Body:**
```json
{
  "targetEmail": "principal@myschool.edu"
}
```
* **Success Response (HTTP 200 OK):** Performs SMTP handshake and dispatches verification message.
