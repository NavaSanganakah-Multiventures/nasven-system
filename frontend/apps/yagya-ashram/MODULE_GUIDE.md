# Yagya Ashram Module Guide

## 1. Module Identity
**Name:** `yagya-ashram`
**Type:** Next.js Frontend Application
**Language:** Hindi (User Interface), English (Code/Commits)
**Domain:** Yagya Ashram Official Website
**Brand:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED / NASVEN

## 2. Technical Scope
- **Framework:** Next.js 15 (App Router)
- **Styling:** Tailwind CSS + PostCSS
- **State/Data:** Pure React (No third-party state managers unless shared)
- **API Communication:** Communicates with the core backend (`backend/services/core-api`)

## 3. Strict Rules (As per Samvidhan)
1. **Zero External Lock-in:** Do not add Firebase, Vercel, Supabase, or AWS SDKs.
2. **Hindi Only UI:** The entire user interface, including metadata, tags, text, and placeholders, MUST be in strict, formal Hindi.
3. **No Database URLs:** Do not include any database URLs or backend secrets in the frontend code.
4. **Line Limit:** No file should exceed 250 lines. Break down into smaller components if needed.

## 4. Development Workflow
- To run locally: `pnpm run dev`
- To build: `pnpm run build`
- To lint: `pnpm run lint`

## 5. Integration
- Ensure all API endpoints match the documented specs in `backend/docs/*.md`.
- Shared UI components should be sourced from `frontend/packages/ui` if available.
