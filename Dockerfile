# Production Dockerfile for Nasven Backend Monorepo
# 100% Zero Vendor Lock-In - Runs identically on VPS, Docker, or Bare-Metal Linux
# Runtime: Hono.js Core API (backend/services/core-api) via tsx on Port 3000

FROM node:20-slim AS base
WORKDIR /app

# Step 1: Install Dependencies
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# Step 2: Copy Source Code
COPY . .
ENV NODE_ENV=production

# Step 3: Production Runtime (TypeScript executed directly via tsx)
EXPOSE 3000
ENV PORT=3000

CMD ["npx", "tsx", "backend/services/core-api/src/server.ts"]