# LMS & Gurukul Suite - AI Module Guide

**Scope:** `frontend/apps/lms`  
**Backend API Specification:** `backend/docs/lms.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications (`crm/`, `books/`, etc.).
2. Consume endpoints strictly from `backend/docs/lms.md` (`/api/v1/lms/*`).
3. Core features: Scholar Register (SR Master), Transfer Certificates (TC), Batches, Daily Attendance, Timetable, Live Vedika (LiveKit WebRTC + Whiteboard).

