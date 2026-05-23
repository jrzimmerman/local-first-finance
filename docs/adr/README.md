# Architecture Decision Records

Per [adr.github.io](https://adr.github.io/) conventions. Each ADR captures
the **Context** that forced a decision, the **Decision** itself, the
**Consequences**, and conditions under which it should be **revisited**.

ADRs are append-only history. Superseding an ADR adds a new ADR that
references the old; we never edit the old in place.

## Index

| #                                                              | Title                                                                  | Status   |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| [001](001-backend-language-typescript-node-24.md)              | Backend language is TypeScript on Node 24 LTS                          | Accepted |
| [002](002-analytics-engine-sqlite-v1-duckdb-v7.md)             | Analytics engine — SQLite views/CTEs in v1, DuckDB sidecar Phase 7+    | Accepted |
| [003](003-budgeting-modes-cap-v1-others-v2.md)                 | Budgeting — cap mode in v1; other three modes in v2                    | Accepted |
| [004](004-manual-ingestion-v1-watcher-v2.md)                   | Manual `finance ingest` in v1; chokidar watcher deferred to v2         | Accepted |
| [005](005-no-decimal-library-v1.md)                            | No decimal library in v1; in-house `packages/utils/money`              | Accepted |
| [006](006-money-wire-format-string-bigint.md)                  | Money wire format is `{ amount_minor: string, currency: string }`      | Accepted |
| [007](007-drizzle-orm-over-raw-sqlite.md)                      | Drizzle ORM over raw `better-sqlite3` queries                          | Accepted |
| [008](008-three-layer-ingestion-append-only-raw-and-staged.md) | Three-layer append-only ingestion; raw + staged never deleted          | Accepted |
| [009](009-docker-compose-as-default-runtime.md)                | Docker Compose as the default user-facing runtime                      | Accepted |
| [010](010-cross-account-transfer-reconciliation.md)            | Cross-account transfer reconciliation — four-tier deterministic engine | Accepted |
