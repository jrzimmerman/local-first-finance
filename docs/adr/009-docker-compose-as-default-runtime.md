# ADR-009: Docker Compose as the default user-facing runtime

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §14, Implementation Plan §0.9

## Context

Three deployment shapes for a local-first multi-service app:

1. **Bare-metal `pnpm dev`** for everyone — including non-developer end-users.
2. **Container-only.** Bare-metal unsupported.
3. **Hybrid.** Docker Compose is the README quickstart; bare-metal is the
   contributor path (`docs/contributing.md`).

A fourth option (full Kubernetes manifests) was rejected as drastic overkill
for a single-user app.

## Decision

Hybrid:

- `docker compose up` is the canonical first-run experience in the README.
- `pnpm dev` is the contributor experience for fast iteration.
- Two compose files:
  - `compose.yaml` — production-style: prebuilt images, Nginx-served client,
    `127.0.0.1`-only published ports.
  - `compose.dev.yaml` — development: bind-mounted source, Vite HMR, Hono
    `tsx --watch`, drizzle-kit live.

The user's `data/` directory **always lives on the host filesystem** via
bind mount. Never a named volume. This preserves the local-first guarantee:
the SQLite DB, Layer 1 raw bytes, and Layer 2 staged JSONL never live in a
container's writable layer or a Docker-managed volume.

`better-sqlite3` is rebuilt against the container's musl/glibc inside the
Dockerfile build stage. Host `node_modules/` is never mounted into the
container, only source code (compose.dev.yaml uses an anonymous volume on
`/app/node_modules` to preserve the container's copy).

Two containers (api + client). The client container runs nginx serving the
Vite build; the api container runs Node 24 + `@hono/node-server`.

## Consequences

- **Positive:** non-developer users get a one-command quickstart; the same
  images run inside a future Tauri sidecar (Phase 15); host
  filesystem is the source of truth so `cp -a data/ <somewhere>` is a valid
  backup.
- **Negative:** developers need Docker installed; native module rebuild adds
  ~30 s to the first `docker compose build`.
- **Mitigations:** bare-metal `pnpm dev` is always supported; Docker Buildkit
  layer caching keeps subsequent builds fast.

## Revisit if

- A use case appears that the host filesystem can't satisfy
  (multi-machine sync prefers a server tier; that's a v2+ concern under a
  future "sync" ADR).
