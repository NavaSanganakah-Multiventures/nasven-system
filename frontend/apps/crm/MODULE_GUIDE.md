# CRM Pipeline - AI Module Guide

**Scope:** `frontend/apps/crm`  
**Backend API Specification:** `backend/docs/crm.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications.
2. Consume endpoints strictly from `backend/docs/crm.md` (`/api/v1/crm/*`).
3. Core features: Leads, Contacts, Deals pipeline, Follow-up reminders.
