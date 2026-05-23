# ADR-002: Analytics engine — SQLite views/CTEs in v1, DuckDB sidecar Phase 7+

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.5 (FR-5.6), Implementation Plan §7.6

## Context

Five v1 reports drive the analytics requirement:
`v_cashflow_monthly`, `v_spend_by_category`, `v_net_worth`,
`v_top_merchants`, `v_recurring_candidates`. They're all integer aggregations
over `Cents` columns plus a few date-bucket joins, sized at a few-hundred-K
transaction rows in the worst realistic case.

Choices:

- **SQLite views and CTEs only.** Smallest moving parts, no second engine.
- **DuckDB sidecar.** Read-only ATTACH against the same SQLite file, or read
  Layer 2 staged JSONL directly. Strong OLAP performance.
- **PostgreSQL or other.** Adds an out-of-process database and contradicts
  the local-first guarantee.

## Decision

Ship v1 with SQLite views + CTEs only (`packages/analytics/views/`). All v1
reports are integer additions over indexed columns; performance budgets
(<200 ms for 50k transactions on M-series, per PRD NFR-2) are achievable
without a second engine.

**Reserve DuckDB for Phase 7+.** The three-layer storage model (ADR-008)
already stores Layer 2 as DuckDB-readable JSONL, so introducing DuckDB later
is purely additive: no schema migration, no data movement, just a new
analytics consumer.

## Consequences

- **Positive:** one engine, one query language, one driver, one binary.
  Migrations only touch SQLite.
- **Negative:** no columnar/vectorized execution; some 1M-row reports might
  exceed budgets — handled by the Phase 7 spike.
- **Mitigations:** the analytics layer hides behind a query interface from
  day one (Phase 7.2 "existing query helpers remain the public interface"),
  so swapping the engine doesn't ripple into routes.

## Revisit if

- The Phase 7 benchmark shows SQLite missing the latency target on a
  realistic dataset.
- A workload appears that needs window functions or arbitrary cross-table
  aggregations that SQLite's planner mis-optimizes.
