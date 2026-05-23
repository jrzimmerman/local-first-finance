# ADR-004: Manual `finance ingest` in v1; chokidar watcher deferred to v2

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.1, Implementation Plan Phase 2 + Phase 10

## Context

The Mint successors all auto-sync via Plaid/MX/Yodlee/SimpleFIN. We
deliberately don't (PRD §3.2 non-goals). That leaves three feasible
file-ingestion patterns:

1. **Manual one-shot:** user runs `finance ingest <file>` or uses the UI
   import wizard.
2. **Drop-folder + filesystem watcher:** `chokidar` watches `data/imports/`
   and pipes new files through the same pipeline.
3. **Daemon polling a remote drop zone:** cloud bucket / NAS folder.

Pattern (3) breaks the local-first guarantee. (1) and (2) are both valid;
the question is which one v1 ships.

## Decision

v1 ships manual ingest only:

- CLI: `finance ingest <file> | --dir <path>`
- UI: `POST /ingest/upload` drag-and-drop / file picker

Both paths converge on a single internal entry point
`IngestionPipeline.ingestFile(path)` so a v2 chokidar watcher is **purely
additive** — it just calls the same function on each filesystem event.

## Consequences

- **Positive:** smaller v1 surface; no daemon to crash/restart; ingest is
  always explicit and auditable.
- **Negative:** users must remember to download statements monthly.
- **Mitigations:** the v2 watcher (Phase 10) requires zero refactoring;
  it's a 50-line chokidar setup that calls `ingestFile()`.

## Revisit if

- Friction surveys show users skipping monthly imports because they
  forget — accelerate Phase 10 watcher.
