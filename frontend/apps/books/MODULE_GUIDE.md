# Books & Invoicing - AI Module Guide

**Scope:** `frontend/apps/books`  
**Backend API Specification:** `backend/docs/books.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications.
2. Consume endpoints strictly from `backend/docs/books.md` (`/api/v1/books/*`).
3. Core features: GST Invoicing, Ledger, Payment Receipts, Financial Dues verification.

