# Desk & Support Tickets - AI Module Guide

**Scope:** `frontend/apps/desk`  
**Backend API Specification:** `backend/docs/desk.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications.
2. Consume endpoints strictly from `backend/docs/desk.md` (`/api/v1/desk/*`).
3. Core features: Support Tickets, SLA tracking, Assignments.

