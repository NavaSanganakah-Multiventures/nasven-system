# Production Dockerfile for Nasven Backend Monorepo
# 100% Zero Vendor Lock-In - Runs identically on VPS, Docker, or Bare-Metal Linux
# Runtime: Hono.js Core API (backend/services/core-api) via tsx on Port 3000

FROM node:22.24.0-bookworm-slim AS base
WORKDIR /app

# Step 1: Install Dependencies
COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps --engine-strict

# Step 2: Copy Source Code
COPY . .
ENV NODE_ENV=production

# Step 2b: Sync verified canonical Drik data pack & pure Graha Laghava engine from nasven-astrology (pinned SHA).
ARG NASVEN_ASTROLOGY_REF=94c57de9a0f3f800d48ffa67a7128a56a08a7919
RUN node backend/scripts/astrology/sync-nasven-astrology.mjs --target shared/astrology-data/drik --ref "$NASVEN_ASTROLOGY_REF" \
 && node backend/scripts/astrology/sync-grahalaghava.mjs --target shared/astrology-engines/grahalaghava --ref "$NASVEN_ASTROLOGY_REF"

# Step 3: Production Runtime (TypeScript executed directly via tsx)
EXPOSE 3000
ENV PORT=3000

CMD ["npx", "tsx", "backend/services/core-api/src/server.ts"]