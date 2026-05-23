# local-first-finance

Local-first, open-source personal finance application. **Pre-release; not yet
licensed for public use.**

The product targets the gap left by Mint and the privacy/cost frustrations
users report with Monarch, YNAB, Copilot, Simplifi, and Rocket Money:
subscription creep, sync failures, opinionated single-mode budgeting, and
data egress concerns.

- **Local-first.** Your data lives on disk, in your `data/` directory. No
  cloud sync, no aggregator credentials, no telemetry.
- **Ingestion from PNC, Chase, Vanguard, Wells Fargo** via user-downloaded
  CSV, OFX, QFX, QBO statement files.
- **Numeric correctness by construction.** `bigint` minor units for money;
  canonical decimal strings for share counts/prices; no floating-point money
  anywhere; property tests + ESLint rule enforce the rule.
- **Polished React 19 UI** + first-class CLI. Every UI action has a CLI
  equivalent.

## Status

Phase 0 (repo foundation) **complete** as of 2026-05-23. Phase 1 (storage,
schema, money helpers) is next. See [`docs/PRD.md`](docs/PRD.md) and
[`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the full design.

## Quickstart

The canonical quickstart is `docker compose up` once Phase 0 ships the
Dockerfiles. Until then, contributors should use the bare-metal path:

```bash
pnpm install
cp .env.example .env
# (database, ingestion, and UI scaffolds land in Phase 1+)
```

## Documentation

- [`docs/PRD.md`](docs/PRD.md) — Product Requirements Document
- [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — phased build plan with per-phase completion status
- [`docs/architecture.md`](docs/architecture.md) — overall architecture
- [`docs/adr/`](docs/adr/) — architecture decision records (ADR-001 ... ADR-010)
- [`docs/getting-started.md`](docs/getting-started.md) — user quickstart (drafted in Phase 9)
- [`docs/ingestion.md`](docs/ingestion.md) — per-institution download instructions
- [`docs/schema.md`](docs/schema.md) — data model reference
- [`docs/rules-cookbook.md`](docs/rules-cookbook.md) — categorization rule examples
- [`docs/contributing.md`](docs/contributing.md) — contributor workflow
- [`docs/privacy.md`](docs/privacy.md) — what stays local
- [`docs/security.md`](docs/security.md) — threat model + reporting

## License

Not yet licensed for public use. License will be selected in Phase 9 from
{MIT, Apache-2.0, AGPL-3.0}. Until then this repository is "all rights
reserved" and is not yet open source.
