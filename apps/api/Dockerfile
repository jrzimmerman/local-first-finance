# syntax=docker/dockerfile:1.7
#
# apps/api/Dockerfile — multi-stage Node 24 + dumb-init build for the Hono API.
#
# better-sqlite3 is rebuilt against the container's musl/glibc inside the
# build stage. Host node_modules is NEVER mounted into the runtime; only
# source code is.
#
# Layout follows implementation Plan §0.9. See ADR-009.

# -----------------------------------------------------------------------------
# Base — Node 24 on Alpine; pnpm via corepack; build toolchain for native deps.
# -----------------------------------------------------------------------------
FROM node:24-alpine AS base
RUN apk add --no-cache dumb-init python3 make g++ \
 && corepack enable \
 && corepack prepare pnpm@11.1.2 --activate
WORKDIR /app

# -----------------------------------------------------------------------------
# deps — install workspace dependencies. Uses BuildKit cache for pnpm store.
# -----------------------------------------------------------------------------
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
# Copy every workspace package.json so pnpm can resolve the full graph.
COPY apps/api/package.json apps/api/
COPY apps/cli/package.json apps/cli/
COPY apps/client/package.json apps/client/
COPY packages/ ./packages/
COPY tools/ ./tools/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# -----------------------------------------------------------------------------
# build — compile TypeScript for api + cli + storage.
# -----------------------------------------------------------------------------
FROM deps AS build
COPY tsconfig.base.json ./
COPY apps/api ./apps/api
COPY apps/cli ./apps/cli
COPY packages ./packages
COPY tools ./tools
RUN pnpm -F @local-first-finance/storage build \
 && pnpm -F @local-first-finance/api build \
 && pnpm -F @local-first-finance/cli build

# -----------------------------------------------------------------------------
# runtime — copy compiled output + production node_modules into a slim image.
# -----------------------------------------------------------------------------
FROM node:24-alpine AS runtime
RUN apk add --no-cache dumb-init tini \
 && corepack enable \
 && corepack prepare pnpm@11.1.2 --activate
WORKDIR /app

ENV NODE_ENV=production

# Copy lockfile + workspace metadata for `pnpm` to resolve workspace symlinks
# at runtime if needed (the storage/cli packages cross-import via workspace).
COPY --from=build /app/pnpm-lock.yaml /app/pnpm-workspace.yaml /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/
COPY --from=build /app/apps/cli/dist ./apps/cli/dist
COPY --from=build /app/apps/cli/package.json ./apps/cli/

COPY apps/api/docker-entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 4317

# Healthcheck targets the /healthz endpoint that exists from Phase 0.
HEALTHCHECK --interval=10s --timeout=3s --retries=3 --start-period=15s \
  CMD wget -qO- http://127.0.0.1:4317/healthz || exit 1

ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/entrypoint.sh"]
CMD ["node", "apps/api/dist/index.js"]
