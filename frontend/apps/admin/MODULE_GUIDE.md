# Admin & Tenant Control Center - AI Module Guide

**Scope:** `frontend/apps/admin`  
**Backend API Specification:** `backend/docs/subscriptions.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications.
2. Consume endpoints strictly from `backend/docs/subscriptions.md` (`/api/v1/subscriptions/*`).
3. Core features: Dynamic Plans Management, Quotas, Feature Gating, Dual-Zone SMTP Configuration.

