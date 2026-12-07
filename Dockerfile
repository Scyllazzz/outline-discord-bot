
# ==========================================
# BASE IMAGE
# ==========================================
FROM node:26-bookworm-slim AS base

WORKDIR /app

# ==========================================
# DEPENDENCIES
# ==========================================
FROM base AS deps

COPY package.json package-lock.json ./

RUN npm ci

# ==========================================
# BUILD APPLICATION
# ==========================================
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Placeholder hanya untuk proses build.
# Kredensial asli diberikan saat container berjalan.
ENV OUTLINE_URL=https://book.sobatjagoan.com
ENV OUTLINE_API_KEY=build-placeholder

RUN npm run build

# ==========================================
# PRODUCTION RUNNER
# ==========================================
FROM base AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

WORKDIR /app

# Membuat user untuk dashboard
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

# Next.js public files
COPY --from=builder --chown=nextjs:nodejs \
    /app/public ./public

# Next.js standalone output
COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/standalone ./

COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/static ./.next/static

# Dependencies termasuk tsx untuk Kei Bot
COPY --from=builder --chown=nextjs:nodejs \
    /app/node_modules ./node_modules

# Source code bot
COPY --from=builder --chown=nextjs:nodejs \
    /app/src/bot ./src/bot

# Source code Outline API library
COPY --from=builder --chown=nextjs:nodejs \
    /app/src/lib ./src/lib

# TypeScript configuration untuk tsx
COPY --from=builder --chown=nextjs:nodejs \
    /app/tsconfig.json ./tsconfig.json

# Data directory
RUN mkdir -p /app/data \
    && chown -R nextjs:nodejs /app/data

USER nextjs

EXPOSE 3000

# Default: menjalankan dashboard
CMD ["node", "server.js"]
