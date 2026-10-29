# Astrology & Jyotish Suite - AI Module Guide

**Scope:** `frontend/apps/astrology`  
**Backend API Specification:** `backend/docs/worker.md`  
**Shared Design System:** `@nasven/ui` in `frontend/packages/ui`  

## Module Isolation Rules
1. AI operating in this directory must NEVER modify files in adjacent applications.
2. Consume endpoints strictly from `backend/docs/worker.md` (FastAPI worker for Ephemeris, Kundali, Horoscopes, Panchang).
3. Core features: Kundali Charts, Dasha calculations, Vedic Panchang, Horoscope matching.

