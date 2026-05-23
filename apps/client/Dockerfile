# syntax=docker/dockerfile:1.7
#
# apps/client/Dockerfile — Vite build → nginx static-serve.
#
# The api container (Dockerfile in apps/api/) runs Node + Hono.
# This client container is pure static asset serving with an SPA fallback so
# TanStack Router's client-side routes resolve correctly.
#
# Layout follows implementation Plan §0.9. See ADR-009.

# -----------------------------------------------------------------------------
# build — install workspace, compile Vite production bundle.
# -----------------------------------------------------------------------------
FROM node:24-alpine AS build
RUN corepack enable && corepack prepare pnpm@11.1.2 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/cli/package.json apps/cli/
COPY apps/client/package.json apps/client/
COPY packages/ ./packages/
COPY tools/ ./tools/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

COPY tsconfig.base.json ./
COPY apps/client ./apps/client
COPY packages ./packages

ARG VITE_API_BASE_URL=http://127.0.0.1:4317
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm -F @local-first-finance/client build

# -----------------------------------------------------------------------------
# runtime — nginx Alpine serving the Vite dist with an SPA fallback.
# -----------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runtime
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html

EXPOSE 4318

HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4318/ || exit 1
