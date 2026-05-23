# ADR-008: Three-layer append-only ingestion; raw + staged never deleted

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.3.1.1 + §6.1, Implementation Plan §2.1 — §2.7

## Context

Ingestion options for bank statement files:

- **One-shot parse + commit:** read file → insert transactions → forget the
  bytes. Simplest. Loses everything when a parser bug is fixed later or a
  normalization rule changes.
- **Two-layer (raw + DB):** keep original bytes; re-parse possible. Good
  but conflates "parsed but not normalized" with "normalized." Reparse
  forces full pipeline replay.
- **Three-layer (raw → staged → DB):** isolate parsing from normalization.
  Either layer rebuildable from the one below it. DuckDB-friendly. Bigger
  disk footprint.

The single most important user-stated requirement: _"never want to clean
up these files so we can rebuild them in the future or reingest."_

## Decision

Three-layer storage:

1. **Layer 1 — raw bytes.** Gzipped, content-addressed by SHA-256, under
   `data/raw/<yyyy>/<mm>/<sha>.<ext>.gz`. Same file dropped twice = one row.
2. **Layer 2 — staged rows.** Parsed JSONL, gzipped, keyed by
   `(file_object_id, parser_version)`. DuckDB-readable natively.
3. **Layer 3 — canonical SQLite.** Normalized transactions with FKs back to
   `file_object_id` + `raw_import_item_id`.

Plus an optional **Layer 4 — Parquet** export, regenerable from Layer 3, not
a source of truth.

**Layer 1 and Layer 2 are strictly append-only.** No `unlink`, `rm`,
`rename` (over existing path), or `truncate` calls anywhere in
`packages/ingest/src/storage/{raw,staged}-store.ts`. Enforced by:

- A grep test in CI (`scripts/ci-check-append-only.sh`).
- A property test that ingests a fixture set and asserts every file written
  is still present at test teardown.
- Reviewer rejection of any PR introducing the forbidden APIs.

## Consequences

- **Positive:** parser bugs are recoverable (`reparse`); normalization
  changes don't touch the bank's original bytes (`renormalize`); DuckDB
  Phase 7+ attaches Layer 2 with zero migration; disaster recovery from a
  corrupted DB is feasible.
- **Negative:** ~50 MB disk for 10 years of monthly statements (gzipped).
  Negligible.
- **Mitigations:** the append-only invariant is enforced architecturally,
  not by hope.

## Revisit if

- A future regulatory requirement explicitly mandates a retention limit, in
  which case implement _export-then-delete_ migration with Layer 1/2 still
  preserved off-device first.
