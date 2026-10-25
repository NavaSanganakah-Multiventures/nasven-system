# Production Dockerfile for Nasven Backend Monorepo
# 100% Zero Vendor Lock-In - Runs identically on VPS, Docker, or Bare-Metal Linux

FROM node:20-slim AS base
WORKDIR /app

# Step 1: Install Dependencies
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps

# Step 2: Copy Source Code & Build
COPY . .
ENV NODE_ENV=production
RUN npm run build

# Step 3: Production Runtime
EXPOSE 3000
ENV PORT=3000

CMD ["npm", "start"]
