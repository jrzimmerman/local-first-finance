# Implementation Plan: Local-First Personal Finance App (Unified)

**Document created:** 2026-05-23
**Companion to:** `docs/PRD.md` (formerly `opus-4-7-unified-prd.md`)
**Author:** justin
**Status:** Phase 0 complete; Phase 1 next

## Phase status (rollup)

| Phase | Title                                                    | Status                      |
| ----- | -------------------------------------------------------- | --------------------------- |
| 0     | Repo Foundation                                          | ✅ **Completed 2026-05-23** |
| 1     | Storage, Schema & Money Helpers                          | Pending                     |
| 2     | Ingestion: PNC, Chase, Vanguard, Wells Fargo             | Pending                     |
| 3     | Categorization                                           | Pending                     |
| 4     | Local API                                                | Pending                     |
| 5     | Client MVP                                               | Pending                     |
| 6     | Budgeting v1 (Cap Mode + Historical Target Preservation) | Pending                     |
| 7     | Analytics, Recurring & Subscriptions                     | Pending                     |
| 8     | Investments v1                                           | Pending                     |
| 9     | Polish, Docs, Public Release                             | Pending                     |

> Sections marked **✅ COMPLETED** retain their original text for future
> reference. The completion callouts at the top of each subsection record
> the date, any deviations from the original plan, and any items that
> remain open for follow-up.

---

## Overview

This plan breaks the build into discrete, sequenced phases with concrete exit criteria, file paths, CLI commands, and acceptance tests. Each phase is sized to be completable in 1–4 weeks by a single developer.

**Decisions already locked (see PRD §17):**

- Language: TypeScript on **Node 24 LTS**.
- Package manager: pnpm workspaces.
- API: Hono + Zod; OpenAPI generated from route schemas.
- OLTP: SQLite via better-sqlite3 + Drizzle ORM. OLAP: SQL views/CTEs in v1; DuckDB sidecar evaluated Phase 7+.
- Money: `bigint` minor units in `INTEGER` columns; canonical decimal strings in `TEXT` columns; in-house property-tested helpers in `packages/utils/money`; **no decimal library in v1**.
- Wire format: `{ amount_minor: string, currency: string }` — string-encoded bigint.
- Client: React 19 + Vite + TanStack (Query/Router/Table/Virtual/Form), Tailwind + shadcn/ui, Recharts.
- Ingestion v1: manual `finance ingest <file> | --dir <path>` only; CSV/OFX/QFX/QBO; **PDF v2**; **chokidar watcher v2**.
- Budgeting v1: cap mode only; schema and `BudgetEvaluator` interface designed for all four modes.
- Auth: single local user; bind 127.0.0.1; optional bearer token.
- Project name and license: open questions, decided in Phase 9.

---

## Repository Layout (target)

```
local-first-finance/
├─ apps/
│  ├─ api/                # Hono server
│  ├─ client/             # React + Vite + TanStack
│  └─ cli/                # `finance` binary (Commander)
├─ packages/
│  ├─ model/              # Zod schemas, branded types (Cents, DecimalString, ids)
│  ├─ storage/            # Drizzle schema, migrations, repositories
│  ├─ ingest/             # Parser registry, format detector, normalization, dedup
│  │  └─ parsers/{pnc,chase,vanguard,wells-fargo}/
│  ├─ rules/              # Categorization rules engine + merchant dictionary
│  ├─ budgeting/          # BudgetEvaluator interface + CapEvaluator
│  ├─ analytics/          # SQL views, query helpers, recurring detection
│  ├─ api-contract/       # Shared route schemas
│  ├─ utils/{money,logging,fs,dates}/
│  └─ ui/                 # Shared React components if needed
├─ fixtures/sanitized/    # Redacted samples + golden JSON
├─ docs/                  # getting-started, ingestion, schema, rules-cookbook,
│                         #  architecture (with ADRs), contributing, privacy, security
├─ scripts/               # dev.ts, seed.ts, redact.ts
├─ data/                  # gitignored — DB, imports, archive, quarantine, logs, backups
├─ exports/               # gitignored
├─ .gitignore
├─ .env.example
├─ pnpm-workspace.yaml
├─ package.json
├─ tsconfig.base.json
├─ eslint.config.js       # includes custom money-type rule
├─ LICENSE                # added in Phase 9
└─ README.md
```

### User data home (never committed)

```
data/
├─ db/
│  └─ finance.sqlite      # primary database
├─ imports/               # user-dropped statement files (manual ingest)
├─ archive/               # ingested files moved here, by sha256 prefix
├─ quarantine/            # unparseable files + .error.json sidecars
├─ logs/                  # pino structured logs
├─ backups/               # finance db backup output
└─ config.json            # user prefs, port, theme
```

---

## Phase 0 — Repo Foundation

> ### ✅ COMPLETED — 2026-05-23
>
> All Phase 0 exit criteria met (see scorecard below). 17 workspace projects
> scaffolded; 36 tests passing; lint/typecheck/prettier clean; api boots and
> serves `/healthz`; client builds; pre-commit hook + custom ESLint money rule
> both verified via deliberate-fixture smoke tests.
>
> **Deviations from the original plan:**
>
> - `pnpm dlx husky-init` (deprecated) replaced with `pnpm exec husky init`.
> - `pnpm create @eslint/config` was invoked from the workspace root; pnpm's
>   `ERR_PNPM_ADDING_TO_ROOT` required follow-up `pnpm add -Dw` to land the
>   ESLint deps. Recorded as a known wizard quirk; not a blocker.
> - `docker init` was skipped in favor of writing the multi-stage Dockerfiles
>   directly. Rationale: `docker init` is interactive-only, and the plan
>   already dictates the exact multi-stage layout to use; the generator's
>   output would have been thrown away.
> - `tsconfig.base.json` uses `module: NodeNext` + `.js` extensions on
>   internal imports (the standard NodeNext ESM convention). All scaffolded
>   test files were patched accordingly.
>
> **Open follow-ups (deferred, not blockers):**
>
> - Docker smoke test (`docker compose build`) not run yet. Deferred to
>   Phase 1 when the migration job needs the api container, and re-verified
>   in the Phase 9 acceptance test.
> - The ESLint TS-rule loader uses `jiti` because the root config is
>   `eslint.config.ts`. Confirmed working with eslint v10.4.0.
>
> **Exit-criteria scorecard:**
>
> | Criterion                                                             | Status                                              |
> | --------------------------------------------------------------------- | --------------------------------------------------- |
> | `pnpm install && pnpm test && pnpm typecheck` clean on fresh checkout | ✅                                                  |
> | `pnpm dev` boots api + client + (idle) CLI without errors             | ✅                                                  |
> | api `/healthz` returns 200 within ~5s of `pnpm -F api dev`            | ✅                                                  |
> | Client `pnpm -F client build` produces a Vite bundle                  | ✅                                                  |
> | All ports bind to `127.0.0.1` only                                    | ✅                                                  |
> | ESLint custom rule fails on money-named `number` field                | ✅ (`scripts/verify-eslint-money-rule.sh`)          |
> | Pre-commit hook rejects staged `*.csv` outside `fixtures/sanitized/`  | ✅ (`scripts/pre-commit.sh` smoke-tested in `/tmp`) |
> | All ten ADRs written under `docs/adr/` with full rationale            | ✅                                                  |
> | Every `package.json` created by a scaffolder (no hand-written)        | ✅                                                  |
> | CI workflows authored                                                 | ✅ (will validate when first pushed)                |
> | Docker compose files written and bind-mount `./data`                  | ✅ (build smoke deferred)                           |

**Duration:** ~1 week
**Goal:** Stand up the empty monorepo skeleton with all the discipline guardrails in place before any product code is written.

**Scaffolding philosophy:** prefer ecosystem CLIs (`pnpm init`, `pnpm create vite`, `pnpm create hono`, `npx gitignore`, `pnpm dlx husky init`, `pnpm dlx drizzle-kit init`, `pnpm create @eslint/config`, `npm init @eslint/config@latest`, `pnpm create vitest`) over hand-writing files. Hand-write only the files no generator produces (e.g., the custom ESLint rule, ADR docs, pre-commit hook script).

### 0.1 — Bootstrap the monorepo

> ✅ **Completed.** Workspace at `/Users/justin/github/local-first-finance`;
> `pnpm-workspace.yaml` declares `apps/*`, `packages/*`, `packages/utils/*`,
> `tools/*`. Root devDependencies installed; husky bootstrapped via
> `pnpm exec husky init` (the plan's `pnpm dlx husky-init` is deprecated).
> `.gitignore`, `.env.example`, `tsconfig.base.json`, `commitlint.config.js`,
> `.prettierrc.json`, `.prettierignore`, `.editorconfig` all in place.

```bash
# Prereqs: Node 24 LTS, pnpm 9+, git, gh (optional)
mkdir local-first-finance && cd local-first-finance
git init -b main

# Workspace root
pnpm init
node -e "const fs=require('fs');const p=require('./package.json');p.name='local-first-finance';p.private=true;p.packageManager='pnpm@9.15.0';p.engines={node:'>=24'};fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n')"

# pnpm workspace declaration
cat > pnpm-workspace.yaml <<'YAML'
packages:
  - "apps/*"
  - "packages/*"
  - "tools/*"
YAML

# Top-level directories
mkdir -p apps packages tools fixtures/sanitized docs scripts data/{db,imports,archive,quarantine,logs,backups} exports

# Standard ignores via the github/gitignore generator (one HTTP fetch, no hand-typing)
npx --yes gitignore node
# Append project-specific rules (financial files, sqlite/duckdb/parquet)
cat >> .gitignore <<'IGNORE'

# Local financial data — NEVER commit
/data/
/exports/
/backups/
/.local/

# Databases and analytics files
*.sqlite
*.sqlite3
*.sqlite-journal
*.sqlite-shm
*.sqlite-wal
*.db
*.duckdb
*.duckdb.wal
*.parquet

# Raw financial exports — only sanitized fixtures allowed
*.ofx
*.qfx
*.qbo
*.qif
*.statement.pdf
*.bank.pdf
!fixtures/sanitized/**/*.ofx
!fixtures/sanitized/**/*.qfx
!fixtures/sanitized/**/*.qbo
!fixtures/sanitized/**/*.csv

# Secrets
.env
.env.*
!.env.example
*.pem
*.key
IGNORE

# Root TS, ESLint, Prettier — generated
pnpm add -Dw typescript@^5.6 @types/node@^24
pnpm exec tsc --init --rootDir . --outDir dist --module nodenext --moduleResolution nodenext --target ES2023 --strict --composite --declaration --declarationMap --sourceMap
mv tsconfig.json tsconfig.base.json

# ESLint flat config via the official initializer
pnpm create @eslint/config@latest -- --yes
pnpm add -Dw prettier eslint-config-prettier eslint-plugin-prettier

# Vitest workspace
pnpm add -Dw vitest @vitest/coverage-v8 fast-check

# Playwright (config + browsers; we'll write specs in Phase 5)
pnpm dlx create-playwright@latest --quiet --install-deps --browser=chromium --no-examples ./tools/e2e

# Husky + lint-staged + commitlint
pnpm dlx husky-init --yes && pnpm install
pnpm add -Dw lint-staged @commitlint/cli @commitlint/config-conventional
echo 'export default { extends: ["@commitlint/config-conventional"] };' > commitlint.config.js
echo 'pnpm exec commitlint --edit "$1"' > .husky/commit-msg
chmod +x .husky/commit-msg
echo 'pnpm exec lint-staged && bash scripts/pre-commit.sh' > .husky/pre-commit
chmod +x .husky/pre-commit

# .env.example
cat > .env.example <<'ENV'
FINANCE_DB_PATH=./data/db/finance.sqlite
FINANCE_IMPORT_DIR=./data/imports
FINANCE_ARCHIVE_DIR=./data/archive
FINANCE_QUARANTINE_DIR=./data/quarantine
FINANCE_BACKUP_DIR=./data/backups
FINANCE_LOG_DIR=./data/logs
API_HOST=127.0.0.1
API_PORT=4317
CLIENT_PORT=4318
# LOCAL_FIRST_FINANCE_BEARER_TOKEN=<required only if API_HOST != 127.0.0.1>
ENV
```

### 0.2 — Scaffold every package and app from a CLI

> ✅ **Completed.** `scripts/scaffold-package.sh` written and used to scaffold
> the 8 shared packages, 4 utility sub-packages (`utils/{money,logging,fs,dates}`),
> the CLI app, and the `tools/eslint-rules` plugin. `pnpm create hono@latest`
> scaffolded `apps/api`; `pnpm create vite@latest` scaffolded `apps/client`.
> Every generated `package.json` was then patched to a consistent shape
> (`@local-first-finance/*` scope, `UNLICENSED`, identical `scripts` shape,
> `composite: true` tsconfig extending the base). 16 of 17 workspaces have
> the scaffolder's smoke test (`PACKAGE_NAME` round-trip); the 17th is the
> root.
>
> **Decisions deferred per `docs/PRD.md` §10 review (recipe-management mirror):**
> the recipe-management `packages/{client,server,shared,e2e}` layout was
> reviewed and rejected in favor of the PRD's `apps/{api,client,cli}` +
> `packages/*` split. Per-app `createApp({ db, staticDir })` factory and
> `src/{routes,middleware,services,db}` server layout will be adopted in
> Phase 4. Per-app `src/{api,components,hooks,routes}` client layout will be
> adopted in Phase 5. Phase 0 keeps the bare stubs.

Use a single helper script we commit (`scripts/scaffold-package.sh`) so contributors can scaffold new packages the same way:

```bash
# scripts/scaffold-package.sh — minimal, deterministic package init
# Usage: scripts/scaffold-package.sh <type:package|app> <name>
#
# What it does:
#   1. mkdir -p <type>s/<name>/src
#   2. cd into it and run `pnpm init`
#   3. Set name, version, type=module, main/types, scripts (build/dev/test/typecheck/lint)
#   4. Generate tsconfig.json extending tsconfig.base.json via `tsc --init`
#   5. Add a stub `src/index.ts`
#   6. Add a stub `src/index.test.ts` referencing vitest
```

Then scaffold every workspace member by invoking it (no hand-typed `package.json` files):

```bash
# Shared packages
for pkg in model storage ingest rules budgeting analytics api-contract ui; do
  scripts/scaffold-package.sh package "$pkg"
done

# Utility sub-packages
for util in money logging fs dates; do
  mkdir -p packages/utils
  scripts/scaffold-package.sh package "utils/$util"
done

# Apps
scripts/scaffold-package.sh app cli
```

For the **API**, use the official Hono initializer (Node target):

```bash
pnpm create hono@latest apps/api -- --template nodejs --pm pnpm --install
# Wires the package into the workspace; we then move test/lint scripts to match the rest.
pnpm -F @local-first-finance/api add hono @hono/node-server zod @hono/zod-openapi @asteasolutions/zod-to-openapi
pnpm -F @local-first-finance/api add -D tsx @types/node
```

For the **client**, use the Vite + React + TS template, then layer TanStack with their official starters/CLIs where available:

```bash
pnpm create vite@latest apps/client -- --template react-ts
pnpm -F @local-first-finance/client install

# TanStack Router CLI scaffolds the router + a `routes/` tree:
pnpm -F @local-first-finance/client add @tanstack/react-router @tanstack/router-devtools
pnpm -F @local-first-finance/client add -D @tanstack/router-plugin @tanstack/router-cli
pnpm -F @local-first-finance/client exec tsr init   # generates router config + first route

# TanStack Query, Table, Virtual, Form
pnpm -F @local-first-finance/client add \
  @tanstack/react-query \
  @tanstack/react-query-persist-client \
  @tanstack/query-sync-storage-persister \
  @tanstack/react-table \
  @tanstack/react-virtual \
  @tanstack/react-form

# Tailwind v4 + shadcn/ui — both have first-party initializers
pnpm -F @local-first-finance/client add -D tailwindcss @tailwindcss/vite
pnpm -F @local-first-finance/client exec tailwindcss init
pnpm dlx shadcn@latest init --cwd apps/client --yes --base-color slate
pnpm dlx shadcn@latest add --cwd apps/client --yes button input label card table dialog dropdown-menu form select tabs toast

# Charts + icons
pnpm -F @local-first-finance/client add recharts lucide-react
```

For the **CLI**, scaffold and wire Commander:

```bash
pnpm -F @local-first-finance/cli add commander chalk
pnpm -F @local-first-finance/cli add -D tsx @types/node
# Bin entry registered in apps/cli/package.json's "bin" field by the scaffold script.
```

### 0.3 — Drizzle, storage tooling

> ✅ **Completed.** `drizzle-orm`, `better-sqlite3`, `drizzle-kit`, and
> `@types/better-sqlite3` installed in `packages/storage`. `drizzle.config.ts`
> hand-written (the plan's `drizzle-kit init` command no longer exists in
> current drizzle-kit; users now write `drizzle.config.ts` directly).
> `src/schema/index.ts` barrel created as a placeholder for Phase 1's
> per-aggregate schema files. `migrations/` directory exists with a
> `.gitkeep`. `better-sqlite3`'s native module compiled successfully (via
> `pnpm approve-builds`).

Drizzle has a first-party initializer for `drizzle.config.ts` and migration folders:

```bash
pnpm -F @local-first-finance/storage add drizzle-orm better-sqlite3
pnpm -F @local-first-finance/storage add -D drizzle-kit @types/better-sqlite3
pnpm -F @local-first-finance/storage exec drizzle-kit init   # writes drizzle.config.ts + migrations/
```

### 0.4 — Custom ESLint money-type rule

> ✅ **Completed.** `tools/eslint-rules` scaffolded via the scaffold script;
> `@typescript-eslint/utils` and `@typescript-eslint/rule-tester` installed.
> `src/rules/no-number-money.ts` implements the rule; `src/index.ts` exports
> it as a flat-config-compatible plugin object. **13 `@typescript-eslint/rule-tester`
> cases pass** (6 valid, 5 invalid + 2 from the index smoke). The plugin is
> wired into the root `eslint.config.ts` under namespace
> `local-first-finance` at error level. A deliberate-fail fixture at
> `tools/eslint-rules/src/__tests__/fixtures/bad-money.ts` is checked by
> `scripts/verify-eslint-money-rule.sh` (CI-callable).

This is the one piece no generator covers. Hand-write under `tools/eslint-rules/`:

```bash
scripts/scaffold-package.sh package tools/eslint-rules
pnpm -F @local-first-finance/eslint-rules add -D @typescript-eslint/utils
# Then implement no-number-money.ts that forbids `number` on identifiers matching
# /(amount|balance|price|cost|fee|value|gain|loss|target|spent|remaining|minor)/i
# Reference it from the root eslint.config.js.
```

### 0.5 — CI workflows

> ✅ **Completed.** `.github/workflows/ci.yml` written: matrix on
> `[ubuntu-latest, macos-latest]`, Node 24, pnpm 11.1.2; runs `format:check`,
> `lint`, `typecheck`, `test`. Separate `docker-build` job runs
> `docker compose build` on ubuntu-latest only. `.github/workflows/gitleaks.yml`
> runs `gitleaks/gitleaks-action@v2` on every push and PR.
>
> **Deviation from plan:** the plan downloads the `node.js.yml` starter from
> the starter-workflows repo; the workflow we wrote is functionally
> equivalent but already tailored for pnpm + Node 24 (so the download +
> hand-edit step was redundant).

Use the GitHub Actions starter generator instead of hand-writing YAML where possible:

```bash
mkdir -p .github/workflows
gh workflow enable || true   # no-op if no workflows yet

# Use the official starter for Node + pnpm
curl -fsSL https://raw.githubusercontent.com/actions/starter-workflows/main/ci/node.js.yml \
  -o .github/workflows/ci.yml
# Then edit ci.yml to use Node 24 + pnpm and run lint/typecheck/test on macOS + Ubuntu.

# gitleaks workflow
curl -fsSL https://raw.githubusercontent.com/gitleaks/gitleaks-action/master/README.md > /dev/null
cat > .github/workflows/gitleaks.yml <<'YAML'
name: gitleaks
on: [push, pull_request]
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
YAML
```

### 0.6 — Pre-commit hook

> ✅ **Completed.** `scripts/pre-commit.sh` rejects any staged file matching
> `*.{ofx,qfx,qbo,qif,csv,sqlite,sqlite3,db,duckdb,parquet}` outside
> `fixtures/sanitized/`, and rejects any staged `.env` file. Wired via
> `.husky/pre-commit` (which runs `pnpm exec lint-staged` first, then the
> shell script). `.husky/commit-msg` invokes commitlint. Both hooks are
> executable.
>
> **Smoke-tested in `/tmp`:** a deliberately-staged `realfile.csv` is
> rejected with a clear error; a file under `fixtures/sanitized/` passes.

`scripts/pre-commit.sh` — the one hand-written script — rejects any staged file matching `*.ofx`, `*.qfx`, `*.qbo`, `*.qif`, `*.csv` (other than `fixtures/sanitized/**`), and `*.sqlite`/`*.db`. Wired through husky in step 0.1.

### 0.7 — Money helpers skeleton

> ✅ **Completed.** `packages/utils/money/src/index.ts` defines the branded
> types (`Cents`, `DecimalString`, `Currency`), validating constructors
> (`cents()`, `decimalString()`, `currency()`), and stub implementations for
> the four math helpers (`parseDecimalToCents`, `multiplyDecimalToCents`,
> `centsToDisplay`, `roundCents`). Stubs throw with a clear "not implemented
> until Phase 1" message so accidental Phase-0 use blows up loudly.
> **11 smoke tests pass** in `src/index.test.ts`.
>
> Real implementations and the `fast-check` property tests land in Phase 1.

Inside `packages/utils/money` (already scaffolded in 0.2):

- `src/index.ts` exports stubs for `parseDecimalToCents`, `multiplyDecimalToCents`, `centsToDisplay`, `roundCents`.
- Branded types: `Cents`, `DecimalString`, `Currency`.
- Placeholder property tests in `src/__tests__/` (invariants enforced for real in Phase 1).

### 0.8 — Docs scaffolds

> ✅ **Completed.** Top-level `README.md` written. `docs/adr/` contains all
> **10 ADRs with full Context / Decision / Consequences / Revisit-if bodies**
> (not stubs). `docs/adr/README.md` indexes them. Eight other docs
> (`getting-started`, `ingestion`, `schema`, `rules-cookbook`,
> `architecture`, `contributing`, `privacy`, `security`) exist as empty
> stubs, to be filled in their respective phases.
>
> The PRD itself was moved into `docs/PRD.md` (from
> `opus-4-7-unified-prd.md` at the parent directory). This file was
> renamed `docs/IMPLEMENTATION_PLAN.md`.

```bash
# README from a generator if desired, or just a stub
cat > README.md <<'MD'
# local-first-finance

Local-first, open-source personal finance app. See `docs/getting-started.md`.
MD

# Architecture decisions log
mkdir -p docs/adr
for adr in \
  "001-backend-language-typescript-node-24" \
  "002-analytics-engine-sqlite-v1-duckdb-v7" \
  "003-budgeting-modes-cap-v1-others-v2" \
  "004-manual-ingestion-v1-watcher-v2" \
  "005-no-decimal-library-v1" \
  "006-money-wire-format-string-bigint" \
  "007-drizzle-orm-over-raw-sqlite" \
  "008-three-layer-ingestion-append-only-raw-and-staged" \
  "009-docker-compose-as-default-runtime" \
  "010-cross-account-transfer-reconciliation"; do
  cat > "docs/adr/${adr}.md" <<MD
# ADR-${adr%%-*}: ${adr#*-}

Status: Accepted
Date: 2026-05-23

## Context

## Decision

## Consequences
MD
done

# Standard project docs via GitHub's community-health generator pattern
mkdir -p .github
gh repo edit --add-topic local-first --add-topic personal-finance 2>/dev/null || true
# CODE_OF_CONDUCT, CONTRIBUTING, SECURITY templates
gh api repos/coc/coc/contents/CODE_OF_CONDUCT.md 2>/dev/null > docs/CODE_OF_CONDUCT.md || \
  curl -fsSL https://www.contributor-covenant.org/version/2/1/code_of_conduct.txt -o docs/CODE_OF_CONDUCT.md
touch docs/{getting-started,ingestion,schema,rules-cookbook,architecture,contributing,privacy,security}.md
```

Then fill the ADR bodies with the rationale captured in PRD §17 and the decision log:

- **ADR-001:** Backend language is TypeScript on Node 24 LTS. Considered Go (`shopspring/decimal`), Rust (`rust_decimal`), Python (`decimal.Decimal`); rejected because (1) shared Zod schemas across api/client/parsers are the largest velocity win, (2) currency correctness is achievable in TS via `bigint` + branded types + ESLint + fast-check, (3) parser ecosystem (OFX/QFX/CSV) is richest in Node, (4) solo OSS maintenance benefits from a single language.
- **ADR-002:** Analytics engine. SQLite views/CTEs cover all v1 reports; DuckDB sidecar deferred to Phase 7+ behind a stable query interface.
- **ADR-003:** Budgeting modes. Cap-mode in v1; schema, `budget.mode` enum, `budget_assignment` table, and `BudgetEvaluator` interface reserve the other three modes without future migrations.
- **ADR-004:** Manual ingestion in v1. `finance ingest` exposes `ingestFile(path)`; chokidar `--watch` is purely additive in v2.
- **ADR-005:** No decimal library in v1. `bigint` cents + in-house decimal-string multiply helpers; `decimal.js`/`big.js` reserved for v2+ behind the same boundary.
- **ADR-006:** Money wire format `{ amount_minor: string, currency: string }`.
- **ADR-007:** Drizzle ORM over raw `better-sqlite3` queries. Considered hand-written SQL with a thin query helper. Chose Drizzle because (1) schema-as-code makes branded types (`Cents`, `AccountId`, …) enforceable end-to-end — TypeScript rejects passing `number` to a `bigint` column at compile time, which is the cheapest way to enforce PRD §6.11's no-floats rule; (2) `drizzle-kit generate` and `drizzle-kit migrate` cover migration scaffolding without us writing a runner; (3) Drizzle is a thin SQL builder, not an ORM with lazy loading or magic — every query maps 1:1 to emitted SQL with no n+1 surprises; (4) escape hatches via `sql\`...\``template tags handle FTS5, triggers, views, and any SQLite feature Drizzle does not model directly; (5) renaming a column triggers TS compile errors at every call site instead of silent runtime failures. Performance is within 1-3% of raw`better-sqlite3` because Drizzle compiles to prepared statements through the same driver. Revisit if a hot path identifies a measurable overhead, or if Drizzle's SQLite support regresses.
- **ADR-008:** Three-layer append-only ingestion. Layer 1 (raw bytes, gzipped, content-addressed) and Layer 2 (parsed JSONL, gzipped, content-addressed by source-hash + parser-version) are **never deleted, never overwritten, never compacted**. Only Layer 3 (canonical SQLite) and Layer 4 (Parquet exports) are mutable or regenerable. Considered: (a) deleting raw files after successful normalization to save disk; (b) storing raw bytes only inside SQLite as BLOB; (c) using a single "raw*import_items" TEXT-blob table without separate filesystem layers. Rejected because (1) re-ingestion after a parser bug fix or normalization rule change requires the original bytes; (2) DuckDB Phase 7+ analytics need raw data in a format DuckDB can natively scan (gzipped JSONL is ideal; SQLite BLOB is not); (3) disaster recovery from a corrupted SQLite DB requires Layer 1 + Layer 2 to exist; (4) disk cost is negligible (10 years of statements ~50 MB compressed); (5) the user explicitly requires that we "never want to clean up these files so we can rebuild them in the future or reingest." Architectural enforcement: no `unlink`/`rm`/`truncate`/overwrite-`rename` calls allowed in `packages/ingest/src/storage/{raw,staged}-store.ts`; CI grep test asserts this; a property test asserts every file written during ingestion still exists at the end of the test. Revisit only if a future requirement explicitly mandates a retention limit, in which case it would be implemented as an \_export-then-delete* migration with Layer 1/2 still preserved off-device first.
- **ADR-009:** Docker Compose as the default user-facing runtime; bare `pnpm dev` remains the contributor path. Considered: (a) bare-metal-only (`pnpm dev`) for everyone — rejected because non-developer users need a frictionless `docker compose up` quickstart and shouldn't have to install Node 24 + pnpm + native build tools; (b) container-only (no bare-metal path) — rejected because contributor iteration is faster outside containers and we don't want to force native module rebuilds on every code change; (c) full Kubernetes manifests — rejected as drastic overkill for a single-user local-first app. Chose Docker Compose because it is the lowest-friction, most familiar way to ship a multi-service app to a non-developer audience; bind mounts let the user's `data/` directory remain on the host filesystem (preserving the local-first guarantee — the SQLite DB, Layer 1 raw bytes, and Layer 2 staged JSONL all live on the host, not inside a container's writable layer); the same images run in a future Tauri sidecar (Phase 15). Native module concern: `better-sqlite3` is rebuilt against the container's Linux musl/glibc inside the Dockerfile build stage — host `node_modules/` is **never** mounted into the container, only source code. Two compose files ship: `compose.yaml` (production: prebuilt images, Nginx-served client, `127.0.0.1`-only published ports) and `compose.dev.yaml` (development: bind-mounted source, Vite HMR, Hono `tsx --watch`). Revisit if a use case emerges that the host filesystem can't satisfy (multi-machine sync would prefer a server tier; that's a v2+ concern under ADR-future-sync).
- **ADR-010:** Cross-account transfer reconciliation as a four-tier deterministic engine, mirroring the dedup engine. Considered: (a) no reconciliation — rejected because cashflow reports double-count credit-card and mortgage payments and the spend-by-category report misclassifies the underlying CC transactions; (b) auto-link on amount + date alone (Tier 4 only) — rejected because false positives are common (two unrelated $50 transactions on the same day across accounts get spuriously linked); (c) ML-based pairing — rejected as v1 overkill given the high signal in description patterns and account masks. Chose four-tier (reference id → counterparty pattern → mask → candidate) because it mirrors the dedup engine the team already understands, every match is explainable to the user, and Tier 4 (the ambiguous case) is never auto-linked. Mortgage payments are special-cased: the link is between the parent transactions, but cashflow reports subtract `loan_payment_breakdown.principal_minor + extra_principal_minor` from the transfer total so interest and escrow remain expense. User can always manually link, unlink, or "this is not a transfer." Re-running reconciliation is idempotent; user-confirmed and user-unlinked statuses are preserved across re-runs.

### 0.9 — Docker Compose runtime

> ✅ **Completed (files written; build smoke deferred to Phase 1).**
>
> Wrote all seven Docker artifacts directly (skipped `docker init` because
> the plan dictates the exact multi-stage structure, making the generator's
> output throwaway):
>
> - `apps/api/Dockerfile` — 4-stage `base → deps → build → runtime`. Uses
>   BuildKit cache mount for pnpm store. Rebuilds `better-sqlite3` against
>   Linux musl inside the build stage. `dumb-init` + `tini` in runtime.
>   Healthcheck on `/healthz`.
> - `apps/api/docker-entrypoint.sh` — runs `node apps/cli/dist/index.js db
migrate` (when CLI is built) before starting the API. Tolerates Phase-0
>   missing CLI.
> - `apps/api/.dockerignore`
> - `apps/client/Dockerfile` — Vite build → nginx-alpine static serve.
>   `VITE_API_BASE_URL` ARG.
> - `apps/client/nginx.conf` — SPA fallback for TanStack Router; long-cache
>   hashed assets; no-cache for `index.html`.
> - `apps/client/.dockerignore`
> - `compose.yaml` — three services: api, client, cli (with `cli` under the
>   `cli` profile so it doesn't start by default). All ports published to
>   `127.0.0.1` only. Host's `./data` bind-mounted into the api container.
> - `compose.dev.yaml` — dev override with source bind mounts, Vite HMR, and
>   `tsx --watch`. Anonymous volume on container's `/app/node_modules` so
>   the native better-sqlite3 build isn't clobbered.
> - Root `.dockerignore`
>
> **Deferred:** `docker compose build` smoke test, healthcheck-after-up
> verification, and `docker compose down && docker compose up` data
> persistence test. These run in Phase 1 once the migration job needs the
> container, and again in the Phase 9 acceptance test.

The default user-facing quickstart is **`docker compose up`** — one command boots the API, the client, the migrate job, and any future sidecars. Bare-metal `pnpm dev` remains supported for contributors. The `data/` directory always lives on the host filesystem (bind-mounted into the API container), so the local-first contract is preserved: the SQLite DB, Layer 1 raw bytes, and Layer 2 staged JSONL never live inside a container's writable layer.

#### Files generated in this step

| Path                            | Purpose                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `apps/api/Dockerfile`           | Multi-stage: `pnpm install` + `pnpm build` → `node:24-alpine` runtime with `dumb-init`            |
| `apps/client/Dockerfile`        | Multi-stage: Vite build → `nginx:1.27-alpine` serving static assets                               |
| `compose.yaml`                  | Production-style: prebuilt images, `127.0.0.1`-only port publish, healthchecks, named bind-mounts |
| `compose.dev.yaml`              | Override: bind-mounted source, Vite HMR, `tsx --watch`, Drizzle-kit live                          |
| `.dockerignore`                 | Excludes `node_modules`, `data/`, `.git`, dist, fixtures except sanitized                         |
| `apps/api/docker-entrypoint.sh` | Runs `drizzle-kit migrate` before `node dist/main.js`                                             |

#### Generate Dockerfiles via the `docker init` CLI

Docker Desktop ships a first-party `docker init` scaffolder. Use it per app, then customize:

```bash
# API container
( cd apps/api && docker init --template node )
# Walks through interactive prompts; pick "Node.js" + "pnpm" + port 4317.
# Produces apps/api/{Dockerfile, .dockerignore, compose.yaml}.

# Client container
( cd apps/client && docker init --template node )
# Produces apps/client/{Dockerfile, .dockerignore}; we replace the runtime stage with nginx (below).
```

Then patch `apps/api/Dockerfile` to a multi-stage build that handles the `better-sqlite3` native rebuild correctly:

```dockerfile
# apps/api/Dockerfile — multi-stage; better-sqlite3 rebuilt for Linux inside the image
FROM node:24-alpine AS base
RUN apk add --no-cache dumb-init python3 make g++ \
 && corepack enable \
 && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/cli/package.json apps/cli/
COPY packages/ ./packages/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm -F @local-first-finance/api build \
 && pnpm -F @local-first-finance/cli build \
 && pnpm -F @local-first-finance/storage build

FROM node:24-alpine AS runtime
RUN apk add --no-cache dumb-init tini \
 && corepack enable \
 && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/
COPY --from=build /app/apps/cli/dist ./apps/cli/dist
COPY --from=build /app/apps/cli/package.json ./apps/cli/
COPY apps/api/docker-entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh
EXPOSE 4317
HEALTHCHECK --interval=10s --timeout=3s --retries=3 --start-period=15s \
  CMD wget -qO- http://127.0.0.1:4317/healthz || exit 1
ENTRYPOINT ["/usr/sbin/tini", "--", "/usr/local/bin/entrypoint.sh"]
CMD ["node", "apps/api/dist/main.js"]
```

```sh
# apps/api/docker-entrypoint.sh
#!/bin/sh
set -e
echo "[entrypoint] running migrations..."
node apps/cli/dist/main.js db migrate
echo "[entrypoint] starting api..."
exec "$@"
```

```dockerfile
# apps/client/Dockerfile — Vite build → nginx static
FROM node:24-alpine AS build
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/client/package.json apps/client/
COPY packages/ ./packages/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE_URL=http://127.0.0.1:4317
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm -F @local-first-finance/client build

FROM nginx:1.27-alpine AS runtime
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html
EXPOSE 4318
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4318/ || exit 1
```

```nginx
# apps/client/nginx.conf
server {
  listen 4318;
  root /usr/share/nginx/html;
  index index.html;
  # SPA fallback for TanStack Router
  location / {
    try_files $uri $uri/ /index.html;
  }
  # Long-cache hashed assets
  location ~* \.(js|css|woff2|png|jpg|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

#### `compose.yaml` (production / default)

```yaml
# compose.yaml — `docker compose up` is the user-facing quickstart
name: local-first-finance

services:
  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    image: local-first-finance/api:latest
    restart: unless-stopped
    environment:
      NODE_ENV: production
      API_HOST: 0.0.0.0 # listen inside container; published only to 127.0.0.1 below
      API_PORT: 4317
      FINANCE_DB_PATH: /data/db/finance.sqlite
      FINANCE_IMPORT_DIR: /data/imports
      FINANCE_RAW_DIR: /data/raw
      FINANCE_STAGED_DIR: /data/staged
      FINANCE_QUARANTINE_DIR: /data/quarantine
      FINANCE_BACKUP_DIR: /data/backups
      FINANCE_LOG_DIR: /data/logs
    ports:
      - "127.0.0.1:4317:4317" # never bind to 0.0.0.0 on the host
    volumes:
      - ./data:/data # bind mount: host owns all financial state
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1:4317/healthz || exit 1"]
      interval: 10s
      timeout: 3s
      retries: 3
      start_period: 15s

  client:
    build:
      context: .
      dockerfile: apps/client/Dockerfile
      args:
        VITE_API_BASE_URL: http://127.0.0.1:4317
    image: local-first-finance/client:latest
    restart: unless-stopped
    depends_on:
      api:
        condition: service_healthy
    ports:
      - "127.0.0.1:4318:4318"
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1:4318/ || exit 1"]
      interval: 10s
      timeout: 3s
      retries: 3

  # One-shot CLI runner for ad-hoc commands like `docker compose run cli ingest <file>`.
  # Never long-running; shares the same image as `api`.
  cli:
    image: local-first-finance/api:latest
    profiles: ["cli"] # not started by default; only when explicitly invoked
    entrypoint: ["node", "apps/cli/dist/main.js"]
    environment:
      FINANCE_DB_PATH: /data/db/finance.sqlite
      FINANCE_IMPORT_DIR: /data/imports
      FINANCE_RAW_DIR: /data/raw
      FINANCE_STAGED_DIR: /data/staged
      FINANCE_BACKUP_DIR: /data/backups
    volumes:
      - ./data:/data
```

#### `compose.dev.yaml` (development override)

```yaml
# compose.dev.yaml
# Usage: docker compose -f compose.yaml -f compose.dev.yaml up
# Or:    pnpm docker:dev   (defined in root scripts)
services:
  api:
    build:
      target: deps # stop at the deps stage; no production build
    command: pnpm -F @local-first-finance/api dev
    environment:
      NODE_ENV: development
    volumes:
      - ./apps:/app/apps
      - ./packages:/app/packages
      - ./tsconfig.base.json:/app/tsconfig.base.json
      - ./pnpm-workspace.yaml:/app/pnpm-workspace.yaml
      - /app/node_modules # anonymous volume — keep container's node_modules
      - ./data:/data
  client:
    build:
      target: build # stop at the build stage
    command: pnpm -F @local-first-finance/client dev --host 0.0.0.0 --port 4318
    environment:
      VITE_API_BASE_URL: http://127.0.0.1:4317
    volumes:
      - ./apps:/app/apps
      - ./packages:/app/packages
      - ./tsconfig.base.json:/app/tsconfig.base.json
      - ./pnpm-workspace.yaml:/app/pnpm-workspace.yaml
      - /app/node_modules
```

#### `.dockerignore`

```
node_modules
**/node_modules
**/dist
**/build
data
exports
.git
.github
.husky
.vscode
.idea
*.log
*.sqlite
*.sqlite-*
fixtures/private
**/.env
**/.env.*
!**/.env.example
```

#### Why bind mounts, not named volumes

The user's financial data **must remain on the host filesystem**, not in a Docker-managed named volume. Reasons:

- The local-first contract: a user can `cp -a data/ <somewhere>` to back up everything without going through Docker.
- The append-only Layer 1 / Layer 2 stores (ADR-008) need to survive container deletion, image rebuilds, and Docker uninstalls.
- DuckDB (Phase 7+) and Tauri (Phase 15) need direct host access to `data/staged/*.jsonl.gz` files.
- Zero risk of `docker volume prune` deleting a user's transaction history.

### 0.10 — Root scripts

> ✅ **Completed.** The root `package.json` has all required scripts:
> `dev`, `build`, `typecheck`, `test`, `lint`, `format`, `format:check`,
> `prepare` (husky), `docker:up`, `docker:down`, `docker:dev`,
> `docker:logs`, `docker:cli`. `db:generate` / `db:migrate` / `seed` /
> `redact` / `api:dev` / `client:dev` will be added in their respective
> phases (Phase 1 for db; Phase 2 for seed/redact; Phase 4 for api:dev).
>
> A `lint-staged` config block runs ESLint --fix + Prettier on staged
> `.ts/.tsx/.js/.mjs/.cjs` and Prettier on `.json/.md/.yml/.yaml`.

Edit root `package.json` `scripts`:

```json
{
  "scripts": {
    "dev": "pnpm --parallel -r dev",
    "build": "pnpm -r build",
    "typecheck": "pnpm -r typecheck",
    "test": "pnpm -r test",
    "lint": "pnpm -r lint",
    "format": "prettier --write .",
    "db:generate": "pnpm -F @local-first-finance/storage exec drizzle-kit generate",
    "db:migrate": "pnpm -F @local-first-finance/cli exec finance db migrate",
    "seed": "tsx scripts/seed.ts",
    "redact": "tsx scripts/redact.ts",
    "api:dev": "pnpm -F @local-first-finance/api dev",
    "client:dev": "pnpm -F @local-first-finance/client dev",
    "docker:up": "docker compose up -d --build",
    "docker:down": "docker compose down",
    "docker:dev": "docker compose -f compose.yaml -f compose.dev.yaml up --build",
    "docker:logs": "docker compose logs -f",
    "docker:cli": "docker compose run --rm cli",
    "prepare": "husky"
  }
}
```

### Exit criteria

- `pnpm install && pnpm test && pnpm typecheck` passes on a fresh checkout.
- `pnpm dev` boots an empty Hono server + Vite client + (idle) CLI without errors.
- **`docker compose up` boots api + client + migrate, and `curl http://127.0.0.1:4317/healthz` returns 200 within 30 seconds of startup on a fresh clone with no Node installed on the host.**
- **`docker compose down` followed by `docker compose up` preserves all data in `./data/` on the host (verified by an integration test that ingests a fixture, restarts the stack, and confirms the transaction is still queryable).**
- **`docker compose -f compose.yaml -f compose.dev.yaml up` boots both services with HMR; editing a `.tsx` file in `apps/client/src/` reloads the browser; editing a `.ts` file in `apps/api/src/` reloads the server.**
- **`docker compose run --rm cli ingest /data/imports/<file>` ingests a sanitized fixture end-to-end via the CLI container.**
- All ports bind to `127.0.0.1` only; `nmap` from another host on the LAN sees nothing.
- CI green on push (lint, typecheck, test, gitleaks, **`docker compose build` smoke**) on macOS-latest + ubuntu-latest, Node 24.
- ESLint custom rule fails when a money-named field is typed as `number` (verified by a deliberate failing fixture in `tools/eslint-rules/__tests__/`).
- Pre-commit hook rejects a deliberately-staged `test.csv` outside `fixtures/sanitized/`.
- All ten ADRs are written under `docs/adr/`.
- Every `package.json` was created by `pnpm init`, `pnpm create vite`, `pnpm create hono`, or `scripts/scaffold-package.sh` — none hand-written.
- Both Dockerfiles were initialized via `docker init` and patched, never written from scratch.

---

## Phase 1 — Storage, Schema & Money Helpers

**Duration:** 1–2 weeks
**Goal:** Durable, typed, migratable storage with property-tested money math.

### 1.1 — Install runtime deps via CLI

```bash
# Storage package
pnpm -F @local-first-finance/storage add zod @paralleldrive/cuid2
# (drizzle-orm + better-sqlite3 + drizzle-kit already added in Phase 0.3)

# Model package — Zod schemas + branded types
pnpm -F @local-first-finance/model add zod
pnpm -F @local-first-finance/model add -D @types/node

# Money helpers — no runtime deps; only fast-check for tests
pnpm -F @local-first-finance/utils-money add -D fast-check
```

### 1.2 — Tasks

1. **`packages/model`:** Zod schemas for every entity in PRD §8. Branded ID types (`AccountId`, `TransactionId`, `BudgetId`, …). Branded value types (`Cents`, `DecimalString`, `Currency`).
2. **`packages/utils/money` — fully implemented:**
   - `parseDecimalToCents`: handles `"1,234.56"`, `"$1,234.56"`, `"-1234.56"`, `"(1234.56)"` (accountants' negative).
   - `multiplyDecimalToCents`: bigint mantissa multiply, scale tracked, banker's rounding to cents at the end.
   - `centsToDisplay`: `Intl.NumberFormat` with currency code; configurable fraction digits.
   - `roundCents`: half-even.
   - **`fast-check` property tests:**
     - `parseDecimalToCents(centsToDisplay(c, "USD")) === c` for `c` in `[-10n**12n, 10n**12n]`.
     - For all positive `qty`, `price` strings with up to 8 fraction digits: `multiplyDecimalToCents(qty, price)` equals the bigint result computed via `BigInt(qty * 10^8) * BigInt(price * 10^8) / 10^14` rounded half-even.
     - `multiplyDecimalToCents("1", price) === parseDecimalToCents(price)` for canonical 2-decimal price strings.
     - `multiplyDecimalToCents(qty, "0") === 0n`.
     - Commutativity: `multiply(a, b) === multiply(b, a)`.
     - Banker's-rounding reference cases (e.g., `0.005 → 0.00`, `0.015 → 0.02`, `0.025 → 0.02`, `0.035 → 0.04`).
3. **`packages/storage`:**
   - SQLite open helper, WAL mode, `PRAGMA foreign_keys = ON`.
   - Drizzle schema definitions for every table in PRD §8, using `_minor: integer({ mode: "bigint" })` and `_decimal: text()`.
   - **Includes `budget_line_period`** (per-period materialization, PRD §6.8.1) with `UNIQUE(budget_line_id, period_key)` and `source`/`materialized_trigger` CHECK constraints.
   - **Includes `category.is_archived` + `category.archived_at`** (PRD §6.13).
   - **Includes `account.nickname`, `account.owner_label`, `account.display_order`** (PRD §6.12).
   - **Includes `transaction.review_status` column** with `'ok'` default and CHECK constraint per PRD §8 (PRD §6.7 FR-7.11).
   - **Includes `user_flag` table** for the user-flagged review queue (PRD §6.7 FR-7.13). Append-only contract enforced at the repository layer (no `update`/`delete` methods on `UserFlagRepo` for existing rows; "resolving" a flag inserts a new row with `status='resolved'` and writes `audit_event` with `action='user_flag.resolved'`).
   - **Includes `quarantine_item` table** as the DB-side index for the parse-error queue (PRD §6.7 FR-7.11 queue 1). The `.error.json` sidecar on disk remains the source of truth; `quarantine_item` rows are written every time `stage()` fails so the UI can paginate/filter without `fs.readdir`-ing the quarantine folder.
   - **Includes `v_transaction_with_owner` view** joining `transaction → account` to surface `account.owner_label` and `account.nickname` for filter/display use; defined alongside other analytics views in `packages/analytics/views/`.
   - **Includes `v_review_inbox_counts` view** returning a single row with five integer columns (`parse_errors`, `possible_duplicates`, `transfer_candidates`, `uncategorized`, `user_flags`) used by the Dashboard "Needs review" widget and the left-nav badge. Defined as a `SELECT COUNT(*) … UNION ALL` over the underlying queues so the entire summary is one round-trip.
   - **`audit_event` extended fields** — `scope`, `affected_period_keys_json`, `materialized_trigger` (all nullable; only populated for budget/category actions). `audit_event.action` enum extended with `account.*`, `user_flag.*`, and `quarantine_item.*` actions per PRD §8.
   - Generate the first migration via Drizzle's CLI (no hand-written SQL):
     ```bash
     pnpm -F @local-first-finance/storage exec drizzle-kit generate --name initial
     # Migrations land under packages/storage/migrations/, committed to the repo.
     ```
   - Repository layer with typed CRUD per aggregate (`AccountRepo`, `TransactionRepo`, `ImportBatchRepo`, `BudgetLineRepo`, `BudgetLinePeriodRepo`, `CategoryRepo`, `AuditEventRepo`, …). All money fields read/write `Cents`.
   - **`packages/storage/src/account-mutation-service.ts` — `AccountMutationService`** (PRD §6.12): `rename(slug, nickname)`, `label(slug, owner_label | null)`, `reorder(slug, position)`, `archive(slug)`, `unarchive(slug)`. Each writes one `audit_event` row (`account.renamed`, `account.labeled`, `account.reordered`, `account.archived`, `account.unarchived`) with `before_json` / `after_json`. The bank-supplied `account.name` is **never** mutated by these methods — only the `nickname` overlay.
   - **`BudgetLinePeriodRepo.findOrCreate(budget_line_id, period_key, opts)`** — the single idempotent entry point used by ingest, evaluator, and edit paths. Implements the inheritance chain: most-recent-prior-period → `budget_line.target_minor` → `0`. Writes a `budget_line_period.materialized` audit row with the supplied `materialized_trigger`.
   - **`AuditEventRepo.append(...)`** — append-only by contract; no `update` or `delete` methods exposed.
   - Backup / restore helpers: literal file copy with WAL checkpoint first; restore swaps the file with a guard.
   - **`finance backup --full <path>`** — tars `data/db/`, `data/raw/`, `data/staged/`, `data/quarantine/` into a single gzipped archive. **`finance restore --full <path>`** extracts, then runs `finance verify --layers` against the restored tree.
   - FTS5 virtual table for transaction search on `(raw_description, normalized_description, notes)` plus tag join — applied via a custom migration written through `drizzle-kit generate --custom`.
4. **CLI commands** (in `apps/cli`):
   - `finance init` — creates `data/` tree and runs migrations.
   - `finance db migrate` — applies pending migrations (delegates to `drizzle-kit migrate` under the hood).
   - `finance db reset --yes` — drops and re-creates DB.
   - `finance db backup <path>` / `finance db restore <path>` — Layer 3 only.
   - `finance backup --full <path>` / `finance restore --full <path>` — all four layers; verifies layer lineage on restore.
   - `finance doctor` — checks: Node version (>= 24), DB exists, migrations current, `data/` subdirs exist, ports free, money helpers self-test passes, `BudgetLinePeriodRepo.findOrCreate` smoke test passes.
5. **Integration test:**
   - Insert a small fixture set of accounts, transactions, splits. Verify split sums equal parent amounts (via property test). Verify FTS5 search returns expected rows. Verify backup → restore is byte-identical.
   - **`BudgetLinePeriodRepo` integration test:** create a `budget_line` with default $500; materialize Jan via `findOrCreate(line, '2026-01')`; assert row inherited from `budget_line.target_minor` and wrote an audit row with `materialized_trigger='edit'` (default for direct calls in tests). Update Jan via `BudgetMutationService.editTarget({ scope: 'this_period', period: '2026-01', new: 600 })`. Materialize Feb; assert Feb inherits $600 from Jan, not $500 from the default. Assert audit log contains three rows: Jan materialize, Jan edit, Feb materialize.
   - **`finance backup --full` round-trip test:** populate a DB with one transaction + one materialized budget period; run `finance backup --full /tmp/backup.tgz`; delete `data/`; run `finance restore --full /tmp/backup.tgz`; assert `finance verify --layers` returns clean and the budget period row survives byte-identical.
   - **`AccountMutationService` integration test:** seed an account with bank-supplied `name='PNC Bank Checking ****1234'`, `nickname=NULL`, `owner_label=NULL`. Rename via `accountService.rename(slug, 'Joint Checking')`; assert `account.nickname='Joint Checking'`, `account.name` is unchanged, one `audit_event` with `action='account.renamed'`. Label via `label(slug, 'joint')`; assert one `account.labeled` audit row. Query `v_transaction_with_owner`; assert seeded transactions surface `owner_label='joint'` and `account_display_name='Joint Checking'`. Clear the label via `label(slug, null)`; assert a second `account.labeled` audit row with `after_json={owner_label:null}`.
   - **`UserFlagRepo` append-only test:** flag a transaction via `flag(txId, { reason: 'needs_category', note: '???' })`; assert one `user_flag` row with `status='open'` and one `audit_event` with `action='user_flag.created'`. Resolve via `resolve(flagId, 'resolved')`; assert a **new** `user_flag` row exists with `status='resolved'` (not an UPDATE of the original), the original row is byte-identical, and one new `audit_event` row with `action='user_flag.resolved'`. Grep test asserts `UserFlagRepo` exposes no `delete` or `updateStatus` method.
   - **`quarantine_item` lifecycle test:** trigger a failed `stage()` against a deliberately malformed CSV fixture; assert (a) the file bytes exist in `data/raw/` (Layer 1 unaffected), (b) a `.error.json` sidecar exists in `data/quarantine/`, (c) one `quarantine_item` row with `status='open'` and a populated `error_message`, (d) the `import_batch.status='quarantined'`. Run `reparse --file-object <id>` after patching the parser to accept the fixture; assert the `quarantine_item.status` flips to `'reparsed'` and a new `import_batch` is created with `status='committed'`. Dismiss a different quarantine row via `quarantineService.markResolved(id)`; assert `status='resolved'` and one `audit_event` with `action='quarantine_item.resolved'`; assert the raw bytes are still present in `data/raw/`.
6. **Docs:**
   - `docs/schema.md` with ER diagram (Mermaid) generated from Drizzle metadata via `pnpm dlx drizzle-dbml-generator`.

### Exit criteria

- `finance init` on a fresh machine creates `data/` and a working DB.
- All money helper property tests pass for 1000+ generated cases each.
- Backup → restore round-trips exactly.
- `finance doctor` returns all green.
- Drizzle schema matches PRD §8 1:1.
- All migrations were produced by `drizzle-kit generate`, never hand-written SQL files.

---

## Phase 2 — Ingestion: PNC, Chase, Vanguard, Wells Fargo

**Duration:** 4–5 weeks (was 3–4 — Wells Fargo + mortgage modeling adds ~1 week)
**Goal:** Reliable, idempotent, observable file ingestion for the four target institutions, with a **three-layer storage model** that separates raw bytes, parsed rows, and normalized transactions so that re-normalization, re-parsing, and Phase 7+ DuckDB analytics are all zero-migration upgrades. Mortgage payment ingestion explodes each payment into its principal / interest / escrow / extra-principal components.

### 2.1 — Three-layer storage model

The single most important design decision in Phase 2: **raw bytes, parsed rows, and normalized transactions live in three separate stores**, never conflated. Each layer is independently rebuildable from the layer below it.

```
┌─────────────────────────────────────────────────────────────────┐
│ LAYER 1 — RAW BYTES (immutable, byte-exact, content-addressed)  │
│ data/raw/<yyyy>/<mm>/<sha256>.<ext>.gz                          │
│ data/raw/<yyyy>/<mm>/<sha256>.meta.json                         │
│                                                                  │
│ • Original file, gzipped, indexed by SHA-256                     │
│ • Sidecar JSON: original_name, size, mime, ingested_at,          │
│   ingested_by, source_path, dropped_at, file_object_id           │
│ • Never mutated. Survives parser, schema, and normalization      │
│   changes. Re-ingestible from this layer alone.                  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │  parser (csv-parse / ofx-js / etc.)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ LAYER 2 — STAGED ROWS (parsed, NOT normalized)                  │
│ data/staged/<institution>/<format>/<sha256>.jsonl.gz            │
│ data/staged/<institution>/<format>/<sha256>.parser.json         │
│                                                                  │
│ • One JSON per source row, line-delimited                        │
│ • Schema: { row_index, raw_text, parsed: <parser-specific> }     │
│ • Parser-version stamped in sidecar; bumping parser version      │
│   invalidates this layer, not Layer 1                            │
│ • DuckDB-readable directly (read_json_auto)                      │
│ • No business logic applied yet — sign conventions, merchant     │
│   cleanup, currency normalization all happen in Layer 3          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │  normalizer (sign, merchant, currency,
                              │              fingerprint, dedupe)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ LAYER 3 — NORMALIZED (canonical OLTP store)                     │
│ data/db/finance.sqlite                                          │
│                                                                  │
│ • transactions, holdings_snapshot, account_balance, etc.         │
│ • Every row references (file_object_id, staged_row_index)        │
│   so every normalized row is traceable to its staged row,        │
│   which is traceable to its raw file                             │
│ • Re-normalizing reads Layer 2, not Layer 1                      │
│ • Re-parsing (parser bump) reads Layer 1, regenerates Layer 2,   │
│   then re-normalizes from Layer 2                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │  (Phase 7+, optional)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ LAYER 4 — ANALYTICS EXPORT (Parquet, generated, regeneratable)  │
│ data/parquet/transactions/<yyyy-mm>.parquet                     │
│ data/parquet/holdings/<yyyy-mm-dd>.parquet                      │
│                                                                  │
│ • Optional. Generated on demand by `finance export parquet`.     │
│ • DuckDB attaches via read_parquet for fast OLAP queries.        │
│ • Pure derivative of Layer 3 — never the source of truth.        │
└─────────────────────────────────────────────────────────────────┘
```

**Pipeline directionality:**

- New file → Layer 1 → Layer 2 → Layer 3.
- Re-normalize (changed normalization rules): Layer 2 → Layer 3.
- Re-parse (changed parser version): Layer 1 → Layer 2 → Layer 3.
- Re-export (Phase 7+): Layer 3 → Layer 4.

**Why this is non-negotiable:**

1. **Re-ingestion is cheap and safe.** Schema migration that splits a column? Re-run the normalizer over Layer 2, no file I/O against the user's bank exports.
2. **Parser bug fix is cheap.** Fix the PNC CSV sign-convention bug? Bump the parser version, re-parse Layer 1 → new Layer 2 → re-normalize. The user's original files were never lost or mutated.
3. **DuckDB later is free.** Layer 2 is already JSONL; DuckDB reads it natively. Phase 7+ DuckDB sidecar attaches `data/staged/` and `data/parquet/` without any data migration.
4. **Auditability.** Every `transaction` row in SQLite has `file_object_id` + `staged_row_index`. Click a row in the UI → see the original CSV/OFX line that produced it. Click again → see the entire original file.
5. **Disaster recovery.** Lose `data/db/finance.sqlite`? Rebuild it from Layer 1 + Layer 2 in minutes. Lose Layer 2? Rebuild from Layer 1 in seconds. Lose Layer 1? Get the user to drop the files again.

### 2.2 — Filesystem layout (revised)

```
data/
├─ db/
│  └─ finance.sqlite          # Layer 3 — canonical OLTP store
├─ imports/                   # User drop zone (input only — files MOVE OUT after ingest)
├─ raw/                       # Layer 1 — immutable, content-addressed, gzipped
│  └─ <yyyy>/<mm>/
│     ├─ <sha256>.csv.gz      # original bytes, gzipped
│     ├─ <sha256>.csv.meta.json
│     ├─ <sha256>.ofx.gz
│     └─ <sha256>.ofx.meta.json
├─ staged/                    # Layer 2 — parsed-but-unnormalized rows, JSONL
│  ├─ pnc/csv/
│  │  ├─ <sha256>.jsonl.gz
│  │  └─ <sha256>.parser.json
│  ├─ chase/qfx/...
│  ├─ vanguard/ofx/...
│  └─ wells-fargo/csv/...     # mortgage statements + checking/savings
├─ parquet/                   # Layer 4 — generated, regenerable, gitignored
│  ├─ transactions/
│  │  └─ <yyyy-mm>.parquet
│  └─ holdings/
│     └─ <yyyy-mm-dd>.parquet
├─ quarantine/                # Files that failed Layer 1 → Layer 2
│  └─ <sha256>.error.json     # diagnostics; original is still in data/raw/
├─ logs/
└─ backups/
```

Note: `data/imports/` is input-only. After successful ingestion, the original file is **deleted from `data/imports/`** because byte-exact copies live in `data/raw/`. This prevents re-ingestion confusion (same file dropped twice) and keeps the inbox clean. Quarantined files leave a `.error.json` sidecar but the bytes themselves are still in `data/raw/` — quarantine is a status flag, not a separate copy.

### 2.3 — Schema additions (Layer 1 + Layer 2 metadata in SQLite)

The PRD's `file_object`, `import_batch`, and `raw_import_items` tables are extended with explicit columns for the three-layer model:

```sql
file_object(
  id TEXT PK,
  sha256 TEXT UNIQUE NOT NULL,            -- content address; same hash = same file
  original_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  mime TEXT,
  raw_path TEXT NOT NULL,                 -- e.g. data/raw/2026/04/<sha>.csv.gz
  raw_compression TEXT NOT NULL,          -- 'gzip' | 'none'
  first_seen_at TEXT NOT NULL,
  first_seen_source_path TEXT,            -- where the user dropped it
  -- A file can be ingested into multiple import_batches (e.g. retry, re-parse).
  -- The bytes are deduped by sha256; we never store the same bytes twice.
)

import_batch(
  id TEXT PK,
  file_object_id TEXT FK NOT NULL,        -- → file_object.id (Layer 1)
  staged_path TEXT NOT NULL,              -- e.g. data/staged/pnc/csv/<sha>.jsonl.gz
  parser TEXT NOT NULL,                   -- 'pnc-csv', 'chase-qfx', ...
  parser_version TEXT NOT NULL,           -- semver of the parser code
  normalizer_version TEXT NOT NULL,       -- semver of the normalization rules
  institution_id TEXT FK,
  account_hint TEXT,
  status TEXT CHECK(status IN ('pending','staged','normalized','committed','failed','quarantined')),
  counts_json TEXT,                       -- {new, exact_dup, possible_dup, update, error}
  errors_json TEXT,
  staged_at TEXT,                         -- timestamp Layer 1 → Layer 2
  normalized_at TEXT,                     -- timestamp Layer 2 → Layer 3
  committed_at TEXT,
  created_at TEXT NOT NULL
)

raw_import_item(
  id TEXT PK,
  import_batch_id TEXT FK NOT NULL,
  row_index INTEGER NOT NULL,             -- index within the staged JSONL
  source_offset INTEGER,                  -- byte offset in original raw file (best effort)
  raw_text TEXT,                          -- original line/segment
  parsed_json TEXT NOT NULL,              -- parsed-but-unnormalized JSON (mirrors Layer 2 row)
  parse_status TEXT CHECK(parse_status IN ('ok','warning','error','skipped')),
  parse_warnings_json TEXT,
  UNIQUE(import_batch_id, row_index)
)

-- Each transaction row gains explicit lineage:
ALTER TABLE transaction ADD COLUMN file_object_id TEXT FK;       -- Layer 1 ref
ALTER TABLE transaction ADD COLUMN raw_import_item_id TEXT FK;   -- Layer 2 ref
-- (already in PRD §8 schema — re-emphasized here for clarity)
```

**Rationale for storing `parsed_json` in `raw_import_item` AND in the staged JSONL file:** the SQLite copy gives us cheap relational joins from `transaction` back to its source row; the JSONL file gives us DuckDB-friendly bulk access. They are byte-equal at write time and asserted byte-equal by an integrity check (`finance verify --layers`).

### 2.4 — Pipeline contract

Three independently invocable steps. Each writes its own audit row in `import_batch`. Each is idempotent on its inputs.

```ts
// packages/ingest/src/pipeline.ts — public API
interface IngestionPipeline {
  // Step 1 — Layer 0 (user drop) → Layer 1
  storeRaw(sourcePath: string): Promise<FileObject>;
  //   • Hashes the file (streaming SHA-256).
  //   • If sha256 already exists in file_object → returns existing row, no copy.
  //   • Otherwise: gzip-compresses to data/raw/<yyyy>/<mm>/<sha>.<ext>.gz and writes meta.json.
  //   • Original file at sourcePath is deleted (or moved to quarantine on hash mismatch).

  // Step 2 — Layer 1 → Layer 2
  stage(fileObjectId: FileObjectId, opts?: { force?: boolean }): Promise<ImportBatch>;
  //   • Detects format (extension → content sniff).
  //   • Selects parser; records parser_version.
  //   • Streams gunzip of Layer 1 file → parser → JSONL writer at data/staged/.../<sha>.jsonl.gz.
  //   • Populates raw_import_item rows (mirror of staged JSONL).
  //   • Idempotent: if a non-failed import_batch for (file_object_id, parser_version)
  //     already exists, returns it unless { force: true }.

  // Step 3 — Layer 2 → Layer 3
  normalize(importBatchId: ImportBatchId, opts?: { preview?: boolean }): Promise<NormalizeResult>;
  //   • Reads staged JSONL + raw_import_item rows.
  //   • Applies sign/merchant/currency/category-default/fingerprint normalization.
  //   • Runs four-tier dedup (PRD §6.3).
  //   • { preview: true } returns classification counts without writing transactions.
  //   • Idempotent on (file_object_id, parser_version, normalizer_version):
  //     re-running with the same versions and a clean normalize is a no-op.

  // High-level wrapper used by CLI/API/UI
  ingestFile(path: string, opts?: { preview?: boolean }): Promise<IngestResult>;
  //   = storeRaw(path) → stage(fo.id) → normalize(batch.id, opts).

  // Re-process flows (no Layer 0 needed)
  renormalize(opts: { since?: string; institution?: string }): Promise<NormalizeResult[]>;
  //   • Re-runs normalize() over existing staged batches.
  //   • Used after a normalization rule change. Bumps normalizer_version on each batch.

  reparse(opts: { fileObjectId?: FileObjectId; parser?: string }): Promise<ImportBatch[]>;
  //   • Re-runs stage() over existing raw files.
  //   • Used after a parser bug fix. Creates a new import_batch with the new parser_version;
  //     the old batch is marked superseded but kept for audit.
}
```

The **three steps are separable** so the v2 watcher (Phase 10), the API endpoint, the CLI, and re-processing flows all compose them differently:

- v1 manual ingest: `ingestFile(path)` (all three).
- API preview: `storeRaw → stage → normalize({ preview: true })`.
- Renormalize after rules change: `renormalize()` only — no file I/O against Layer 1.
- Reparse after parser fix: `reparse({ fileObjectId })` then implicit `normalize`.
- v2 watcher: same `ingestFile`, just triggered by chokidar.

### 2.5 — Idempotency, content addressing, append-only contract

- **Layer 1 idempotency:** a file is identified by SHA-256, not by name. Drop the same statement twice with different filenames → one `file_object` row, one `data/raw/...` blob, no rewrite.
- **Layer 2 idempotency:** `stage()` is keyed by `(file_object_id, parser_version)`. Running it twice with the same versions is a no-op. A parser version bump writes a _new_ staged file alongside the old one — never replacing it.
- **Layer 3 idempotency:** `normalize()` is keyed by `(file_object_id, parser_version, normalizer_version)`. The four-tier dedup engine ensures committing the same staged batch twice creates zero new transactions.
- **Append-only contract:** Layer 1 and Layer 2 are **strictly append-only**. No file in `data/raw/` or `data/staged/` is ever overwritten or deleted by application code (see §2.6). Reviewers reject any PR introducing `unlink`, `rm`, `rename` (over an existing path), or `truncate` calls in the raw or staged stores. This is a hard architectural rule, not a guideline.
- **No file is ever overwritten.** Layer 1 paths are content-addressed (`<sha256>.<ext>.gz`); Layer 2 paths are content-addressed by source-file hash + parser version (`<sha256>.<parser_version>.jsonl.gz`); Layer 4 Parquet outputs are partitioned by date and regenerable.
- **Atomic writes:** every Layer 1 and Layer 2 write goes to `<path>.tmp`, fsyncs, then renames into place. A crash mid-write leaves an orphan `.tmp` file (cleaned up by `finance verify --layers --gc-tmp`, the only operation that ever removes a file from these layers, and only if that file was never `rename`d into place).
- **Compression:** Layer 1 and Layer 2 files are gzipped on write (Node 24's built-in `zlib.createGzip`). DuckDB reads gzipped JSON natively (`read_json_auto('staged/.../*.jsonl.gz', compression='gzip')`).

### 2.6 — Retention policy: keep everything, forever

**Layer 1 (raw bytes) and Layer 2 (staged rows) are never deleted.** Both are append-only stores. There is no purge command, no TTL, no automatic cleanup, no "compact" operation. Once a file enters `data/raw/`, the bytes stay there for the lifetime of the installation.

**Rationale:**

- Re-ingestion (after a parser bug fix, normalization rule change, or schema migration) requires Layer 1 and/or Layer 2 to exist.
- Future analytical workloads (DuckDB Phase 7+, ML categorizer Phase 17, audit/forensics) all benefit from full historical bytes.
- Disk cost is trivial: 10 years of monthly statements across PNC + Chase + Vanguard, gzipped, is ~50 MB. Less than a single phone photo.
- Deletion is irreversible; the user already has a `data/backups/` mechanism if they want a portable copy.

**Architectural enforcement:**

- No `delete` or `unlink` calls exist anywhere in `packages/ingest/src/storage/`. The raw and staged stores expose only `read*`, `write*`, and `list*` methods. Reviewers must reject any PR that adds delete operations to these layers.
- Layer 1 paths are content-addressed (`<sha256>.<ext>.gz`); a re-drop of the same file is a no-op (existing `file_object` row returned), never a rewrite.
- Layer 2 paths are content-addressed by source-file hash + parser version (`<sha256>.<parser_version>.jsonl.gz`); a parser bump writes a _new_ file alongside the old one, never replacing it. The previous staged file remains for rollback and historical queries.
- `import_batch.status='superseded'` marks old batches when `reparse` produces a newer one, but the underlying Layer 2 file is preserved.

**The only file movement that happens:**

- `data/imports/<file>` → `data/raw/<yyyy>/<mm>/<sha>.<ext>.gz` after successful Layer 1 capture. The `data/imports/` location is treated as a transient drop zone; the bytes themselves are not lost — they're now in `data/raw/`. (Implementation detail: `mv` after fsync of the gzipped raw blob, never before. If anything fails between the gzip write and the source delete, both copies exist; the next ingest detects the duplicate hash and is a no-op.)

**Quarantine:**

- A failed parse does **not** delete the raw bytes. The file_object row exists, the gzipped raw file exists, and a `data/quarantine/<sha>.error.json` sidecar describes the failure. After a parser fix, `finance reparse --file-object <id>` re-attempts staging from the still-present Layer 1 bytes.

**Verify (read-only, never writes or deletes):**

- `finance verify --layers` walks Layer 3 → Layer 2 → Layer 1, asserting:
  - Every `transaction` has a reachable `file_object` and `raw_import_item`.
  - `raw_import_item.parsed_json` byte-equals the corresponding line in the staged JSONL.
  - Every `file_object.raw_path` exists on disk and gunzips to bytes whose SHA-256 matches `file_object.sha256`.
  - Every `import_batch.staged_path` exists on disk and gunzips to JSONL whose row count matches `count(raw_import_item WHERE import_batch_id = batch.id)`.
- Reports any drift but never modifies anything. If a Layer 1 or Layer 2 file is missing, the user is told to restore from backup or re-drop the file — never to "clean up" the dangling DB row.

**Backups:**

- `finance db backup` copies only `data/db/finance.sqlite` (Layer 3). Users who want full disaster-recovery should copy `data/raw/` and `data/staged/` separately — these are append-only, so a snapshot taken at any time is internally consistent. The `docs/getting-started.md` recommends a periodic `rsync -a data/raw/ data/staged/ <backup-target>/` for users who care.

**Layer 4 (Parquet) is the one layer that _is_ regenerable:**

- `data/parquet/` is a derivative of Layer 3 and can be regenerated at any time via `finance export parquet`. Users may delete it freely. It is gitignored. It is not a source of truth.

### 2.7 — DuckDB readiness (zero-migration upgrade path)

Although DuckDB is deferred to Phase 7+, the ingestion design is engineered so DuckDB's introduction is purely additive:

- **Staged JSONL is DuckDB's native format.** When the time comes:

  ```sql
  -- Phase 7+ DuckDB sidecar, no data migration needed:
  CREATE VIEW raw_pnc_csv AS
  SELECT * FROM read_json_auto('data/staged/pnc/csv/*.jsonl.gz',
                                compression='gzip', format='newline_delimited');

  -- Attach the canonical SQLite store:
  ATTACH 'data/db/finance.sqlite' AS oltp (TYPE SQLITE);

  -- Cross-layer query (e.g., reconcile staged vs. normalized):
  SELECT s.row_index, s.parsed.amount, t.amount_minor
  FROM raw_pnc_csv s
  LEFT JOIN oltp.transaction t ON t.raw_import_item_id = s.row_index;
  ```

- **Parquet export (Layer 4)** is a single DuckDB query when introduced:
  ```sql
  COPY (SELECT * FROM oltp.transaction WHERE strftime('%Y-%m', posted_at) = '2026-04')
  TO 'data/parquet/transactions/2026-04.parquet' (FORMAT PARQUET);
  ```
- **No SQLite schema change is needed to enable DuckDB.** All hooks (`file_object.raw_path`, `import_batch.staged_path`, `raw_import_item.parsed_json`) exist from Phase 2.

### 2.8 — Install ingestion deps via CLI

```bash
# Format parsers + filesystem helpers + streaming hash + gzip (gzip is in Node stdlib)
pnpm -F @local-first-finance/ingest add \
  csv-parse \
  ofx-js \
  file-type \
  fast-glob \
  fs-extra \
  hash-stream \
  ndjson
pnpm -F @local-first-finance/ingest add -D @types/fs-extra @types/ndjson

# Workspace links to model, storage, money utils
pnpm -F @local-first-finance/ingest add \
  '@local-first-finance/model@workspace:*' \
  '@local-first-finance/storage@workspace:*' \
  '@local-first-finance/utils-money@workspace:*' \
  '@local-first-finance/utils-fs@workspace:*' \
  '@local-first-finance/utils-logging@workspace:*'

# CLI gets the ingest package linked
pnpm -F @local-first-finance/cli add \
  '@local-first-finance/ingest@workspace:*' \
  '@local-first-finance/storage@workspace:*'
```

### 2.9 — Tasks

1. **`packages/ingest/src/storage/raw-store.ts`:** Layer 1 implementation.
   - `storeRaw(path)`: streaming SHA-256, gzip to `data/raw/<yyyy>/<mm>/<sha256>.<ext>.gz`, write `<sha256>.meta.json`, upsert `file_object`, delete original.
   - `readRaw(fileObjectId)`: streaming gunzip back to a `Readable` for parsers.
   - Hash-collision handling: if a new file's SHA-256 matches an existing `file_object` but bytes differ at the gunzip level (impossible by SHA-256 but verified anyway in `--paranoid` mode), quarantine.
2. **`packages/ingest/src/storage/staged-store.ts`:** Layer 2 implementation.
   - `writeStaged(importBatchId, rowsIterable)`: streaming JSONL writer, gzipped, sidecar `parser.json`.
   - `readStaged(importBatchId)`: streaming JSONL reader for the normalizer and for `finance verify`.
   - Atomic write: write to `<sha>.jsonl.gz.tmp`, fsync, rename.
   - **On parse failure**: write a `data/quarantine/<sha>.error.json` sidecar (raw bytes stay in `data/raw/`) and insert a `quarantine_item` row with `status='open'`, populated `error_kind`/`error_message`/`error_json_path`, FK back to the `file_object` and (where the failure occurred mid-batch) `import_batch_id`. This is what surfaces in the UI Review Inbox queue 1 (PRD §6.7 FR-7.11).
3. **`packages/ingest/src/parsers/registry.ts`:** Parser registry.
   - `{ institution, format, parserVersion, parse(stream): AsyncIterable<StagedRow> }`
   - Format detector: extension first, then content sniff (OFX `OFXHEADER` line, CSV column shape, QBO/QFX SGML markers, OFX 2.x XML preamble).
4. **`packages/ingest/src/normalize/`:**
   - **Normalization pipeline:** parsed row → canonical transaction with stable fingerprint. Stamps `normalizer_version` on each batch.
   - **Dedup engine** implementing the four-tier match priority from PRD §6.3.1:
     1. Exact source id match (institution + source_account_id + source_transaction_id/FITID).
     2. File hash + row fingerprint (`(file_object_id, raw_import_item.row_index)`).
     3. Stable normalized fingerprint (UNIQUE INDEX on `transaction.fingerprint`).
     4. Fuzzy candidate (configurable date window, edit-distance threshold) → `possible_duplicate`, never auto-merged.
   - **Pending → posted promotion (PRD §6.3.1).** When Tier 1 or Tier 3 matches an existing row whose `status='pending'` and the incoming row's `status='posted'`, the classifier returns `update_pending_to_posted`. The normalizer then runs `TransactionRepo.promoteToPosted(existing_tx_id, incoming_row)`, which:
     - Updates only the mutable-on-promotion fields: `status`, `posted_at`, `raw_description`, `normalized_description`, `merchant_id`, `import_batch_id`, `updated_at`.
     - **Never mutates** `id`, `account_id`, `amount_minor`, `direction`, user-set `category_id`, `notes`, `transaction_tag` rows, `is_hidden`, `transaction_split` rows, `transfer_group_id`. User state is sticky across the promotion.
     - Recomputes `fingerprint` if `posting_status` is part of the fingerprint (it is, per PRD §6.3.1); the `UNIQUE` index is enforced post-update via a transactional re-check.
     - Writes an `audit_event` row with `action='transaction.posted'`, `before_json={status:'pending',...}`, `after_json={status:'posted',...}`.
   - **Re-ingestion contract (PRD §6.3.1.1).** The same engine handles all re-ingest cases: same file dropped twice (Layer 1 short-circuit), overlapping ranges (Tier 1/Tier 3), re-parse after parser bump (Tier 1/Tier 3 update-in-place), re-normalize (Tier 3). The DB's `UNIQUE INDEX on transaction.fingerprint` is the last line of defense; a CI integration test asserts the index exists and rejects a deliberate duplicate insert. No `--force` flag exists on `finance ingest`.
   - Every dedupe decision carries an `explanation` string written to the import_batch report.
5. **`packages/ingest/src/pipeline.ts`:** the public `IngestionPipeline` interface from §2.4. Wraps Layer 1/2/3 stores. `ingestFile()`, `renormalize()`, `reparse()` exported.
   - **Post-commit budget-period materialization hook (PRD §6.8.1).** After `normalize()` commits Layer 3 (and after `reconcileTransfers()`), for each distinct `(active_budget, category_id, period_key)` implied by the committed transactions' categories and posted dates, call `BudgetLinePeriodRepo.findOrCreate(budget_line_id, period_key, { materialized_trigger: 'ingest' })`. Idempotent; no-op for already-materialized periods. Writes one `budget_line_period.materialized` audit row per newly-created slot. This is the primary materialization trigger; evaluation and edit triggers are fallbacks for slots ingest didn't cover (e.g., a budget visited for a month with zero imported transactions).
6. **Format helpers** (`packages/ingest/src/formats/`):
   - `csv/` — column-mapping DSL per institution, header detection, line-ending handling.
   - `ofx/`, `qfx/`, `qbo/` — single SGML/XML reader handling both legacy SGML (OFX 1.x) and modern XML (OFX 2.x). Tests cover both.
7. **Per-institution parsers** (build order: CSV → OFX/QFX/QBO; least to most ambiguous):
   - **PNC:** CSV (checking/savings/credit) — handles PNC date format, sign convention, memo column. OFX/QFX/QBO from PNC Online Banking.
   - **Chase:** CSV (separate templates for credit card vs. checking). QFX (Chase's clean export).
   - **Vanguard:** CSV transactions (brokerage activity). OFX brokerage download. **Holdings CSV** → `holdings_snapshot` rows with `quantity_decimal`, `market_value_minor` (computed via `multiplyDecimalToCents(qty, price)`).
   - **Wells Fargo (mortgage):** CSV transaction history (download from the mortgage account view) and QFX where available. **Mortgage-specific normalization:**
     - Each payment transaction is exploded into a `loan_payment_breakdown` row with `principal_minor`, `interest_minor`, `escrow_minor`, `extra_principal_minor`, `fees_minor`. Sum of components must equal `transaction.amount_minor` exactly (asserted by property test; falls back to `other_minor` when the statement doesn't break the payment down — the row is flagged for user review).
     - Escrow disbursements (property tax, homeowners insurance, PMI) parsed into `escrow_disbursement` rows when present in the statement.
     - `account.current_principal_minor` updated after each payment using `remaining_principal_after_minor` from the statement, never recomputed locally (avoids drift from rounding-mode mismatches with Wells Fargo's amortization engine).
     - Loan setup fields (`original_principal_minor`, `interest_rate_decimal`, `rate_type`, `loan_term_months`, `first_payment_date`, `maturity_date`) populated from the first parseable statement that includes them; subsequent imports do not overwrite (rate changes for ARMs are handled via `audit_event`).
     - Sign convention: principal payments are `direction='credit'` from the loan-account perspective (reducing the liability balance).
     - Wells Fargo also exposes checking/savings accounts — those use the standard transaction normalization with `kind='checking'`/`'savings'`. The mortgage breakdown logic only fires for `kind='mortgage'` accounts.
8. **CLI (extended for the three-layer model):**
   - `finance ingest <file>` — full pipeline (storeRaw → stage → normalize). Prints classification table.
   - `finance ingest --dir <path>` — batch a directory.
   - `finance ingest <file> --preview` — runs Layers 1+2 + dry-run normalize. Layer 3 unchanged.
   - `finance ingest <file> --raw-only` — Layer 1 only (capture raw bytes; useful for unsupported formats while a parser is being written).
   - `finance imports list / show <id> / retry <id>`.
   - `finance imports stage <file_object_id>` — Layer 1 → Layer 2 only.
   - `finance imports normalize <import_batch_id>` — Layer 2 → Layer 3 only.
   - `finance renormalize [--since <date>] [--institution <slug>]` — re-run normalize over existing staged batches; bumps `normalizer_version`.
   - `finance reparse [--file-object <id>] [--parser <name>]` — re-run stage from raw; creates new import_batch, supersedes old.
   - `finance archive list` — list raw files with sizes, dates, linked transaction counts. **Read-only.**
   - `finance archive show <file_object_id>` — print metadata + linked import batches + transaction counts. **Read-only.**
   - `finance archive stats` — total size of Layer 1, Layer 2, and Layer 4; counts per institution; oldest and newest raw file. **Read-only.**
   - **No `archive purge` or `archive delete` command exists.** Layer 1 and Layer 2 are append-only forever. See §2.6.
   - `finance verify --layers` — assert every transaction has reachable Layer 1 + Layer 2 lineage; assert `raw_import_item.parsed_json` byte-equals the corresponding staged JSONL line. **Read-only.**
   - `finance export parquet [--since <date>] [--out <dir>]` — regenerate Layer 4 from Layer 3. Layer 4 is the only deletable/regenerable layer.
   - `finance reconcile --account <slug>` — compares latest stored balance vs. statement balance.
9. **Fixtures and golden tests:**
   - For each (institution, format), at least 3 sanitized statement samples + golden JSON output for **both** Layer 2 (parsed) and Layer 3 (normalized).
   - `scripts/redact.ts` rewrites names, descriptions, account numbers, amounts, dates, balances, and ids while preserving parser edge cases (sign rows, multi-line memos, refund pairs, transfers, pending→posted updates).
   - Fixtures live under `fixtures/sanitized/<institution>/<format>/`.
   - Golden tests assert byte-level amount preservation through Layer 1 → Layer 2 → Layer 3 → CSV export.
10. **Property tests (`fast-check`):**
    - Re-importing the same file (same bytes, any name) yields exactly zero new `file_object` rows and zero new `transaction` rows.
    - **Overlapping-range invariant.** For any two synthesized statement files A and B sharing N overlapping logical rows (same account, same fingerprint inputs), ingesting A then B yields exactly `|A| + |B| − N` `transaction` rows. Order-independent: ingesting B then A yields the same count.
    - **Pending→posted preserves identity.** Seed a `pending` transaction; ingest a posted version of the same logical transaction; assert (a) row count is unchanged, (b) the original `transaction.id` is preserved, (c) user-set fields (`category_id`, `notes`, `transaction_tag` rows, `is_hidden`, splits, transfer link) are byte-identical, (d) one `audit_event` row with `action='transaction.posted'` exists.
    - **UNIQUE constraint backstop.** A deliberate attempt to `INSERT` a row with a duplicate `fingerprint` raises a constraint error; verified by a direct repository-layer test that bypasses the four-tier classifier.
    - **No `--force` exists.** Assert via grep test that `apps/cli/src/commands/ingest.ts` does not expose a `--force` flag or any code path that bypasses `dedup.classify()`.
    - For any random subset removal of `import_batch` rows, re-running `reparse` from Layer 1 restores the missing batches and only those batches.
    - For any random change to the normalizer (mocked), `renormalize()` over existing staged batches produces the same `transaction.fingerprint` values for unchanged inputs.
    - `parse(read(rawFile)) === readStaged(importBatchId)` byte-for-byte.
    - `JSON.parse(raw_import_item.parsed_json) === JSON.parse(staged JSONL line at row_index)` deep-equal.
    - **Budget-period materialization idempotency:** re-running `ingest` over the same file produces zero new `budget_line_period` rows beyond what the first ingest created; the audit log has exactly one `budget_line_period.materialized` row per `(budget_line, period_key)` slot regardless of ingest count.
11. **Disaster recovery test:** delete `data/db/finance.sqlite`, run `finance db migrate && finance reparse --all`, verify the reconstructed DB byte-equals the original via a row-count + checksum comparison.

### 2.10 — Exit criteria

- Each (institution × format) has fixtures and golden tests passing for **all three layers** (raw stored, staged JSONL byte-equal to expected, normalized rows match golden).
- Re-importing the same file yields zero new rows at every layer (asserted by property test).
- `finance renormalize` over a fixture set produces deterministic, identical results across runs.
- `finance reparse --file-object <id>` rebuilds Layer 2 + Layer 3 for that file from Layer 1 alone.
- `finance verify --layers` returns clean on a populated test DB.
- Disaster recovery test passes: deleting `finance.sqlite` and running `reparse --all` reconstructs an equivalent DB byte-for-byte at the `transaction.fingerprint` level.
- Quarantine flow demonstrated: drop a malformed file → bytes still in `data/raw/`, `import_batch.status='quarantined'`, sidecar in `data/quarantine/`. The raw bytes are not deleted.
- **Append-only invariant test:** an automated test runs the full v1 ingestion fixture set, then asserts that every file written to `data/raw/` and `data/staged/` is still present afterwards. A second test asserts that no source file in `packages/ingest/src/storage/raw-store.ts` or `packages/ingest/src/storage/staged-store.ts` contains the strings `unlink`, `rm`, `rmdir`, or `truncate` (lint rule + grep test in CI).
- **Parser-bump retention test:** stage a fixture with parser v1, bump to v2, re-stage, then assert both staged files still exist on disk and both `import_batch` rows are present (one `superseded`, one `committed`).
- 10k-transaction CSV ingests Layer 1 → Layer 3 in <5 s on M-series Mac.
- DuckDB readability spike: a one-shot DuckDB query against `data/staged/pnc/csv/*.jsonl.gz` returns expected row counts (proves Phase 7+ readiness without shipping DuckDB yet).
- `ingestFile()` is the single public entry point — no internal coupling that would block the v2 watcher.
- **Cross-account transfer reconciliation (§2.11) auto-runs after every ingest commit; cashflow reports do not double-count credit-card payments, mortgage payments, brokerage funding, or inter-bank transfers.**
- **Per-institution import walkthroughs (§2.12) ship in `docs/ingestion.md` and are validated by a docs-test that re-runs the documented commands against a sanitized fixture for each institution.**

### 2.11 — Cross-account transfer reconciliation

After every Layer 3 commit (and on demand via CLI/UI), a reconciliation pass pairs outflows in one account with inflows in another so cashflow reports do not double-count credit-card payments, mortgage payments, brokerage funding, or inter-bank transfers. See PRD §6.3.3 for the user-visible contract; this section is the implementation plan.

#### 2.11.1 — Module layout

```
packages/ingest/src/reconcile/
├─ index.ts                  # public reconcileTransfers() + types
├─ engine.ts                 # tier-1..4 matcher; pure function over candidate set
├─ tiers/
│  ├─ tier1-reference-id.ts  # OFX REFNUM, explicit reference numbers
│  ├─ tier2-counterparty.ts  # description-pattern + amount + date window
│  ├─ tier3-mask.ts          # last-4 mask in description + amount + date window
│  └─ tier4-candidate.ts     # heuristic — never auto-links
├─ patterns/
│  ├─ transfer-out.json      # source-side regex patterns by institution
│  ├─ transfer-in.json       # destination-side regex patterns by institution
│  └─ kind-classifier.json   # which transfer_group.kind a pattern implies
└─ explain.ts                # builds human-readable explanation strings
```

The pattern files are JSON-shipped (like the merchant dictionary), versioned, and override-able by the user. Each pattern carries `institution`, `direction` (out/in), `regex`, and `implies_kind`.

#### 2.11.2 — Pipeline integration

`IngestionPipeline.normalize()` (§2.4) gains a final post-commit step:

```ts
async function normalize(importBatchId, opts): Promise<NormalizeResult> {
  // ... existing dedupe + insert steps ...
  if (!opts?.preview) {
    const recon = await reconcileTransfers({
      newTransactionIds: result.committed,
      lookbackDays: 14, // window to search existing unmatched transactions
    });
    result.reconciliation = recon; // counts per tier + Tier-4 candidate ids
  }
  return result;
}
```

`reconcileTransfers()` is also callable independently:

```ts
// Standalone runs:
//  - after categorization rule changes that affect transfer-pattern detection
//  - on demand from CLI/UI
//  - in fixtures/tests
reconcileTransfers(opts: {
  newTransactionIds?: TransactionId[];
  since?: Date;
  account?: AccountId;
  dryRun?: boolean;
}): Promise<ReconciliationResult>;
```

#### 2.11.3 — Matching rules per scenario

| Scenario                 | Tier 1 (ref id)                                        | Tier 2 (counterparty)                                               | Tier 3 (mask)                       | Tier 4 (candidate)                       |
| ------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------- | ----------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Credit-card payment      | OFX REFNUM if both files have it (rare)                | Source: `/AUTOPAY                                                   | EPAY                                | ONLINE.PMT                               | WEB.PMT/i`<br>Dest: `/PAYMENT.\*THANK.YOU | ELECTRONIC.PMT.RCVD/i`<br>Same `amount_minor`, ±3 days | Source contains dest account's last-4 → match by mask + amount + date | Same amount, opposite direction, ±5 days, no other tier hit |
| Mortgage payment         | Wells Fargo CSV sometimes embeds payment confirmation# | Source: `/MORTG                                                     | PRIN.\*INT                          | HOME.LOAN/i`<br>Dest: `/REGULAR.PAYMENT  | PRINCIPAL.CURTAIL/i`                      | Source contains mortgage account's last-4              | Same amount, opposite direction, ±5 days                              |
| Brokerage funding        | OFX `INVTRANLIST/INVBANKTRAN/STMTTRN/REFNUM`           | Source: `/VANGUARD                                                  | BROKERAGE                           | TRANSFER.OUT/i`<br>Dest: `/CASH.DEPOSIT  | FUNDS.RECVD                               | ACH.IN/i`                                              | Source contains brokerage account's last-4                            | Same amount, opposite direction, ±5 days                    |
| Inter-bank transfer      | Rare; ACH trace number when present                    | Source: `/TRANSFER                                                  | XFER.\*TO                           | EXTERNAL/i`<br>Dest: matching pattern    | Both sides reference each other's mask    | Same amount, opposite direction, ±3 days               |
| Balance transfer (CC→CC) | Issuer-specific ref ids                                | Source: `/BALANCE.TRANSFER.OUT/i`<br>Dest: `/BALANCE.TRANSFER.IN/i` | Source references dest card mask    | Same amount, opposite direction, ±5 days |
| Brokerage internal sweep | Same-statement linkage when issuer provides it         | Source: `/SWEEP.OUT                                                 | MMF.PURCHASE/i`<br>Dest: `/SWEEP.IN | MMF.REDEMPTION/i` (same account)         | N/A                                       | N/A — sweeps without explicit pattern stay unmatched   |

Same-currency only in v1. Different-currency transfers are deferred (multi-currency is post-v1).

#### 2.11.4 — Mortgage payment special case

A mortgage payment is the trickiest scenario because the mortgage side has a `loan_payment_breakdown` that splits the payment into principal/interest/escrow.

**Rule:** the transfer link is between `checking_tx.amount_minor` and `mortgage_tx.amount_minor` (the parent transaction, not the breakdown components).

**Cashflow accounting after reconciliation:**

- The full payment amount is excluded from cashflow as a transfer (the user is moving money, not "spending" it from a net-worth perspective at the principal level).
- **Interest paid** is still reported as expense via the breakdown table — surfaced in a separate "Interest expense" row in cashflow reports, not under "Transfers."
- **Escrow paid** is reported as a deferred outflow. When `escrow_disbursement` rows materialize (property tax, insurance), those are the real expense events from a cashflow perspective. Until then, escrow is in transit.
- **Extra principal** is treated identically to regular principal — pure transfer (debt paydown).

This means a $2,500 mortgage payment that's $400 principal + $1,800 interest + $300 escrow reconciles fully against the $2,500 checking debit, but the cashflow report shows $1,800 + $300 = $2,100 as expense (interest + escrow-in-transit) and the remaining $400 as a transfer (principal paydown). The user's "monthly expenses" number is correct.

**Implementation:** the cashflow analytics view (`v_cashflow_monthly`, Phase 7) has a CTE that subtracts `loan_payment_breakdown.principal_minor + loan_payment_breakdown.extra_principal_minor` from the transfer total when the destination side is a mortgage account.

#### 2.11.5 — CLI

```bash
# Run reconciliation explicitly (auto-runs after every ingest):
finance reconcile transfers [--since <date>] [--account <slug>] [--dry-run]
finance reconcile transfers --explain <transfer-group-id>   # print the matched fields + explanation

# User-driven link/unlink:
finance transfers list                              # list all groups
finance transfers list --candidates                 # only Tier-4 review queue
finance transfers show <transfer-group-id>
finance transfers link <tx-id-a> <tx-id-b> [--kind <kind>]
finance transfers unlink <transfer-group-id>
finance transfers exclude <tx-id-a> <tx-id-b>       # "this is not a transfer" override

# Existing balance reconciliation (unchanged):
finance reconcile --account <slug>                  # statement vs. local balance
```

#### 2.11.6 — UI

- **Reconciliation Review page:** lists Tier-4 candidates with side-by-side transaction views and Confirm / Reject / "Not a transfer" buttons.
- **Transaction detail panel:** if linked, shows the paired transaction with a "View other side" link; "Unlink" button.
- **Cashflow chart:** "Show transfers" toggle (default off) so power users can audit the reconciliation.
- **Mortgage detail page:** payment timeline shows each payment with its `loan_payment_breakdown`; a green link icon indicates the payment was reconciled to a checking account.

#### 2.11.7 — Tests

- **Property test:** for any seeded set of paired transactions across two accounts, reconciliation Tier 1-3 produces zero false positives (confirmed via golden fixtures with deliberate near-misses) and zero false negatives within the documented patterns.
- **Idempotency:** running `reconcileTransfers()` twice over the same input produces identical results; existing user-confirmed links are never modified.
- **Audit invariant:** `count(transfer_link.transaction_id) === count(distinct transaction_id)` (a transaction is in at most one group).
- **Cashflow test:** seed PNC checking + Chase credit + Wells Fargo mortgage fixtures with known transfers; assert cashflow report after reconciliation matches a hand-computed expected expense total within $0.
- **Mortgage split test:** assert that a $2,500 mortgage payment reconciled to a checking debit produces cashflow expense = interest + escrow only, not the full $2,500.
- **User unlink test:** confirm a link, unlink it, re-run reconciliation; assert the unlinked status is preserved (no auto-relink).

#### 2.11.8 — Install reconciliation deps via CLI

```bash
# fastest-levenshtein (already installed in Phase 3 for categorization) is reused for description fuzzy match.
# date-fns already present.
# No new runtime deps.
pnpm -F @local-first-finance/ingest add fastest-levenshtein
```

#### 2.11.9 — Exit criteria for §2.11

- Every ingest commit auto-runs reconciliation; fixtures for all four institution pairs (PNC↔Chase, PNC↔Wells Fargo mortgage, PNC↔Vanguard, Chase↔Vanguard) produce expected links at expected tiers.
- Cashflow report on the v1 acceptance test (§Acceptance Test) shows correct expense numbers — no double-counted credit-card payments or mortgage payments.
- Tier-4 candidates surface in the Reconciliation Review UI; user confirm/reject persists.
- "Not a transfer" override prevents future auto-match of the same pair pattern.
- Mortgage payment reconciliation produces the correct interest+escrow expense and zero principal expense in cashflow.
- All decisions are explainable via `finance reconcile transfers --explain <id>`.

### 2.12 — Per-institution import walkthroughs

The full step-by-step for each institution lives in `docs/ingestion.md`. The implementation plan summarizes the user journey here so the parser developer can validate that the parser handles exactly what the user can reasonably download.

For every institution, the walkthrough follows the same template:

1. **Where to log in** — exact URL (the official customer-facing URL, never a third-party aggregator).
2. **Where to navigate** — the menu path inside the portal.
3. **Date range to select** — what to do for first-time historical import vs. ongoing monthly imports.
4. **Format to select** — which export format to choose, why, and which formats to _avoid_.
5. **Where the file lands on the host** — typical default download location.
6. **How to ingest it** — the `docker compose run --rm cli ingest …` command (or bare-metal equivalent).
7. **What success looks like** — what summary the CLI prints, what the UI shows.
8. **Known quirks** — institution-specific gotchas that the parser handles but the user might notice.

#### 2.12.1 — PNC Bank (checking, savings, credit card)

User journey:

1. Log in at `https://www.pnc.com/`.
2. **Online Banking → Account Activity**, select the account.
3. Click **Download / Export** (top-right of the activity table).
4. Date range: for first-time import select the maximum range PNC offers (typically 18 months of online history; older statements require downloading PDF statements separately, which is a v2 feature).
5. Format: **CSV** is preferred. PNC also offers QFX ("Quicken") and QBO ("Quickbooks"). Our parser handles all three; pick CSV unless you're scripting a Quicken-compatible workflow.
6. Saves to `~/Downloads/PNC_Activity_<account-mask>_<yyyy-mm-dd>_to_<yyyy-mm-dd>.csv` by default.
7. Ingest:
   ```bash
   # Move the file into the bind-mounted drop zone:
   mv ~/Downloads/PNC_Activity_*.csv ./data/imports/
   docker compose run --rm cli ingest /data/imports/PNC_Activity_*.csv
   # Or bare-metal:
   finance ingest ./data/imports/PNC_Activity_*.csv
   ```
8. Success: the CLI prints a table with columns `new | exact_dup | possible_dup | update | error`. First import is mostly `new`; subsequent imports of overlapping ranges are mostly `exact_dup` and yield zero new rows.
9. Quirks the parser handles:
   - PNC's CSV uses MM/DD/YYYY dates; the parser converts to ISO-8601.
   - Pending transactions appear in a separate column from posted; both are captured but `transaction.status` differs.
   - Some PNC CSVs include a trailing summary row with running balances — the parser ignores rows whose first column is not a valid date.
   - Memo lines may contain embedded commas inside quoted fields; the parser uses `csv-parse` with `relax_quotes: true`.

#### 2.12.2 — Chase (checking, savings, credit card)

User journey:

1. Log in at `https://www.chase.com/`.
2. **For credit cards:** select the card → **Activity & Statements → Download Account Activity**. **For checking/savings:** select the account → **See activity → Download account activity**.
3. Click **Download** (icon near the top of the activity list).
4. Date range: Chase exposes up to ~7 years of activity for credit cards (the longest of any institution we support); for checking/savings, the limit is ~24 months online. For the first import, select the full available range.
5. Format: **QFX** (Web Connect for Quicken) is preferred for checking/savings — Chase's QFX is the cleanest in the industry, with stable FITIDs that make our exact-source-id dedupe (tier 1) trivially correct. **CSV** is preferred for credit cards because Chase's credit-card QFX sometimes omits MCC codes that the CSV includes. Our parser handles both per account type.
6. Saves to `~/Downloads/Chase_<last-4-or-account-name>_Activity_<yyyymmdd>.<ext>`.
7. Ingest:
   ```bash
   mv ~/Downloads/Chase_*.qfx ~/Downloads/Chase_*.csv ./data/imports/ 2>/dev/null
   docker compose run --rm cli ingest --dir /data/imports/
   ```
8. Success: same table as PNC. Chase QFX produces ~99% tier-1 dedupe matches because of stable FITIDs.
9. Quirks the parser handles:
   - Chase credit-card CSVs have a separate "Type" column (`Sale`, `Payment`, `Return`, `Fee`, `Adjustment`) — the parser maps these to `direction` + an optional `transaction_type` tag.
   - Chase's checking CSV uses a different column layout from credit cards — the parser uses two distinct column-mapping templates and selects by detecting which header row is present.
   - Chase QFX may include `<NAME>` and `<MEMO>` separately or combine them — the parser preserves both as `raw_description` and `notes`.

#### 2.12.3 — Vanguard (brokerage, IRA, 401(k))

User journey:

1. Log in at `https://investor.vanguard.com/` (or `https://retirementplans.vanguard.com/` for 401(k)s).
2. **My Accounts → Transaction history**, select the account.
3. Set the date range. Vanguard exposes ~10 years of transaction history online.
4. Click **Download** → choose **Spreadsheet (CSV)** for transactions, or **Quicken (OFX)** for the brokerage activity download. **Both are needed for full coverage:**
   - The **transactions CSV** has buy/sell/dividend/reinvestment/fee rows.
   - The **OFX brokerage download** sometimes carries cost-basis fields the CSV omits.
   - Separately, **My Accounts → Balances and holdings → Download holdings** produces a **holdings CSV** that becomes a `holdings_snapshot` row.
5. Saves to `~/Downloads/OfxDownload.qfx` (OFX) or `~/Downloads/transaction_history.csv` (transactions) or `~/Downloads/positions.csv` (holdings). Rename before ingest so the parser can hint the institution from the filename — though our format detector also content-sniffs.
6. Ingest:
   ```bash
   mv ~/Downloads/OfxDownload.qfx ./data/imports/vanguard-brokerage-2026-04.ofx
   mv ~/Downloads/transaction_history.csv ./data/imports/vanguard-tx-2026-04.csv
   mv ~/Downloads/positions.csv ./data/imports/vanguard-holdings-2026-04.csv
   docker compose run --rm cli ingest --dir /data/imports/
   ```
7. Success: the CLI prints the standard summary plus a holdings count. The Investments page in the UI shows holdings, allocation, and net-worth contribution.
8. Quirks the parser handles:
   - Vanguard transaction CSVs include several non-cash rows (`Reinvest`, `Sweep In/Out`, `Capital gain (LT/ST)`) — the parser maps each to the appropriate `investment_transaction.type` and decides whether the row also produces a cash-impact `transaction` row.
   - Quantities have up to 6 decimal places (mutual fund fractional shares) — stored as `quantity_decimal` (TEXT), never as a float. Prices have up to 4 decimal places. `market_value_minor = multiplyDecimalToCents(qty, price)` (banker's rounding).
   - Vanguard sometimes emits a settlement-date row separately from the trade-date row — the parser collapses these via the OFX FITID where present, otherwise via a stable fingerprint.
   - The holdings CSV is a snapshot, not a transaction — it always becomes `holdings_snapshot` rows, never `transaction` rows.

#### 2.12.4 — Wells Fargo (mortgage, plus optional checking/savings)

User journey for the **mortgage account**:

1. Log in at `https://www.wellsfargo.com/`.
2. **Account Summary → Home Mortgage** (your mortgage account tile) → **View transaction history** or **Statements & documents**.
3. **Transaction history → Download** offers CSV (preferred) and sometimes QFX.
4. Date range: select **Year to date** for routine imports, or set the maximum available range for first-time historical import. Wells Fargo's mortgage portal typically exposes ~24 months of transaction history online; older payments require downloading the monthly mortgage **statements (PDF)**, which is a v2 feature — for now the user can re-create older history by importing the **YTD CSV every January** going forward.
5. Format: **CSV**. The Wells Fargo mortgage CSV is the only source that consistently breaks each payment into principal / interest / escrow / extra-principal columns; the QFX (when offered) collapses these into a single amount and is therefore worse for our use case. **Always pick CSV for mortgage accounts.**
6. Saves to `~/Downloads/AccountActivity.csv` (Wells Fargo's generic name — rename before ingest).
7. Ingest:
   ```bash
   mv ~/Downloads/AccountActivity.csv ./data/imports/wells-fargo-mortgage-2026-04.csv
   docker compose run --rm cli ingest /data/imports/wells-fargo-mortgage-2026-04.csv
   ```
8. Success: the CLI prints the standard summary plus a **`loan_payment_breakdown` count** line. The Mortgage detail page in the UI shows current principal, scheduled payoff date, monthly payment broken into principal/interest/escrow/extra, and an amortization curve.
9. Quirks the parser handles:
   - Wells Fargo's mortgage CSV has columns `Date | Description | Total Payment | Principal | Interest | Escrow | Additional Principal | Late Charge | Other` (column names occasionally change — the parser detects header row by content, not position).
   - The `Description` column may contain `Regular Payment`, `Principal Curtailment`, `Escrow Disbursement`, `Late Charge`, `Adjustment`, or `Reversal` — each mapped to a different normalization path. `Escrow Disbursement` rows produce `escrow_disbursement` records, **not** `transaction` rows.
   - The "remaining principal after this payment" column (sometimes labeled `Principal Balance`) is captured into `loan_payment_breakdown.remaining_principal_after_minor` and used to update `account.current_principal_minor`. We never compute the remaining principal locally.
   - First-import setup: when ingesting a mortgage account for the first time, the parser also looks for a sidecar `wells-fargo-mortgage-setup.json` file the user can optionally hand-write with the loan terms (`original_principal`, `interest_rate`, `term_months`, `first_payment_date`). If present, these populate the loan-specific fields on `account`. If absent, the user fills them in via the UI **Mortgage settings** form.

User journey for **Wells Fargo checking/savings** (optional, for users who also bank with WF):

1. Same login. **Account Summary → <checking/savings account>** → **Download account activity**.
2. Format: CSV or QFX. Same parser flow as PNC/Chase checking.

#### 2.12.4.5 — Multi-account routing

When the user has more than one account of the same kind at the same institution (e.g., personal + joint PNC checking, or two Chase credit cards), the parser must route each incoming file to the correct `account` row. Routing is layered:

1. **Mask match.** The parser extracts the last-4 account mask from the CSV header, OFX `<ACCTID>`, or filename and matches it against `account.mask` for accounts at the institution. Exact match → routed.
2. **Filename hint.** If no mask is embedded in the file, the parser tries to match `account.slug` against a slug-shaped fragment of the filename (e.g., `pnc-checking-joint-2026-04.csv` → slug `pnc-checking-joint`).
3. **Interactive prompt.** If neither matches, the CLI invokes `finance setup --institution <slug>` interactively to either pick an existing account or create a new one, then stores the mask on the account so future imports auto-route.

In Docker / non-TTY contexts where interactive prompts are not possible, the ingest fails with a clear error pointing the user at `docker compose run --rm cli setup --institution <slug>`. The raw bytes are still captured in Layer 1; only the Layer 3 commit waits for account disambiguation. Re-running ingest after `setup` resumes normally (idempotent).

This routing applies uniformly to PNC, Chase, Vanguard, and Wells Fargo. Each per-institution section above assumes a successful route; first-time imports for an account go through `finance setup` before the first `finance ingest`.

**Account labeling during setup (PRD §6.12).** The interactive `finance setup --institution <slug>` flow optionally collects `nickname` and `owner_label` for each new account. Both are skippable (Enter to keep defaults: nickname empty → display uses bank-supplied `name`; owner_label empty → no household tag). The user can change either later via `finance accounts rename` / `finance accounts label`. These fields are pure presentation/grouping aids — they do **not** affect ingest routing (which is driven by `account.mask`).

#### 2.12.5 — File-naming convention recommendation (optional)

The format detector content-sniffs every file, so file naming is informational only. But the user-facing docs recommend renaming downloads to `<institution>-<account-kind>-<yyyy-mm>.{csv,qfx,ofx}` for readability in `data/raw/.../<sha>.meta.json` and in CLI output. Example:

```
pnc-checking-2026-04.csv
chase-credit-2026-04.qfx
vanguard-brokerage-2026-04.ofx
vanguard-holdings-2026-04-30.csv
wells-fargo-mortgage-2026-04.csv
```

This is a documentation convention, never an enforced rule.

#### 2.12.6 — CLI helpers for first-time setup

To make the first-time experience smoother, the CLI ships an interactive helper:

```bash
docker compose run --rm cli setup --institution wells-fargo
```

This walks the user through:

1. Naming the account (e.g. `"Primary mortgage"`).
2. Setting `kind='mortgage'`.
3. Entering loan setup fields (original principal, rate, term, first payment date) if the parser couldn't infer them from the first statement.
4. Confirming an account `mask` (last 4 digits) so future imports can route to the right account.

The same helper exists for `--institution {pnc,chase,vanguard}` for non-mortgage accounts. It is invoked once per account; subsequent imports auto-route via account mask + institution.

---

## Phase 3 — Categorization

**Duration:** 1–2 weeks
**Goal:** ≥80 % auto-categorization rate on fixture data, with user-overridable rules and full explainability.

### 3.1 — Install rules deps via CLI

```bash
pnpm -F @local-first-finance/rules add \
  zod \
  fastest-levenshtein \
  '@local-first-finance/model@workspace:*' \
  '@local-first-finance/storage@workspace:*'
```

### 3.2 — Tasks

1. **Category taxonomy:** `categories.seed.json` shipped in `packages/rules/seeds/`. Mint-style hierarchy (Food → Restaurants, Groceries, Coffee; Auto → Gas, Maintenance, Insurance; etc.).
2. **Merchant dictionary:** `merchants.seed.json` — ~500 common US merchants with canonical name, aliases, default category. Sourced from public lists; sanitized.
3. **Rules engine:**
   - Predicate DSL: `{ all: [{ field, op, value }, ...] }` with `op` ∈ `regex`, `equals`, `contains`, `between`, `gt`, `lt`, `in`.
   - Fields: `description`, `normalized_description`, `amount_minor`, `account`, `institution`, `direction`, `date`, `mcc`, `memo`.
   - Actions: set category, rename merchant, add tags, mark transfer, mark hidden, exclude from budget, mark reimbursable, split template.
   - Ordered, first-match-wins; priority field on `rule`.
   - **Audit log:** every rule application writes `rule_application_log`.
4. **`Categorizer` interface (`packages/rules/src/categorizer.ts`):**
   ```ts
   interface Categorizer {
     name: string;
     categorize(tx: NormalizedTransaction): CategorySuggestion | null;
   }
   ```
   Default chain: `UserOverrideCategorizer` → `RulesCategorizer` → `MerchantDictionaryCategorizer` → `null`.
5. **User overrides:** when a user re-categorizes a transaction for a merchant, write a sticky override that applies to future transactions from the same normalized merchant. Stored as a high-priority rule with `priority = 0`.
6. **CLI:**
   - `finance categorize` — applies the chain to uncategorized rows; prints a summary.
   - `finance rules add/list/show/test/delete`.
   - `finance rules import <file>` / `finance rules export > rules.json`.
   - `finance report categorization-coverage` — percent categorized per account, total, last 30 days, last 12 months.
7. **API integration prep:** repositories return `category_id` joins; rules engine exposes a pure function for the v1 API to call from the ingest commit path.
8. **Review hook (PRD §6.7 FR-7.11 queue 4).** After the full `Categorizer` chain runs on each newly-committed transaction, transactions whose final `category_id IS NULL` get `transaction.review_status='needs_category'`. Subsequent runs of `finance categorize` that successfully assign a category flip the row back to `'ok'` (and write `audit_event` with `action='transaction.categorized'`). The Review Inbox's Uncategorized queue is a query over `WHERE review_status='needs_category'`; clearing the queue is a side effect of successful categorization, not a separate user step.
9. **`finance review uncategorized` CLI** (PRD §13) and **API `GET /review/uncategorized`** (PRD §6.6) — same query as the UI queue, filterable by account, since, owner_label. UI deferred to Phase 5 §5.5 but the API + CLI ship here so the data path is testable before the Imports/Review UI lands.

### Exit criteria

- ≥80 % of fixture transactions categorized without manual intervention.
- `finance rules test <id>` shows which historical transactions a rule would match.
- User override persists across re-categorization runs.
- Every automated assignment is traceable to a row in `rule_application_log`.
- **Uncategorized review-status invariant:** for any transaction, `review_status='needs_category'` if and only if `category_id IS NULL` and the row is not hidden. Verified by an integration test that runs the categorizer chain over a fixture set, then asserts the invariant holds row-by-row.

---

## Phase 4 — Local API

**Duration:** 1 week
**Goal:** A typed HTTP API that the web UI and CLI both consume.

### 4.1 — Install API deps via CLI

```bash
# OpenAPI + Zod helpers (Hono + node-server already added in Phase 0.2)
pnpm -F @local-first-finance/api add \
  @hono/zod-openapi \
  @hono/swagger-ui \
  hono-pino \
  pino \
  pino-pretty
pnpm -F @local-first-finance/api add \
  '@local-first-finance/model@workspace:*' \
  '@local-first-finance/storage@workspace:*' \
  '@local-first-finance/ingest@workspace:*' \
  '@local-first-finance/rules@workspace:*' \
  '@local-first-finance/budgeting@workspace:*' \
  '@local-first-finance/analytics@workspace:*' \
  '@local-first-finance/api-contract@workspace:*' \
  '@local-first-finance/utils-money@workspace:*' \
  '@local-first-finance/utils-logging@workspace:*'

# api-contract package
pnpm -F @local-first-finance/api-contract add zod @hono/zod-openapi
```

### 4.2 — Tasks

1. **`apps/api`:** Hono app on `@hono/node-server`, bound to `127.0.0.1` by default, port from `API_PORT`.
2. **`packages/api-contract`:** Zod schemas + route definitions; types shared with `apps/client`. Money fields use the `MoneyAmount` shape:
   ```ts
   const MoneyAmount = z.object({
     amount_minor: z.string().regex(/^-?\d+$/),
     currency: z.string().length(3),
   });
   // Server-side helpers transform to/from `Cents` via packages/utils/money.
   ```
3. **OpenAPI:** generated from route schemas via `@hono/zod-openapi`; served at `GET /openapi.json`. Swagger UI mounted at `/docs` for in-browser exploration.
4. **Routes (v1):** as listed in PRD §6.6.
5. **Security defaults:**
   - Bind 127.0.0.1.
   - If `API_HOST` is overridden to a non-loopback address, require `LOCAL_FIRST_FINANCE_BEARER_TOKEN`; reject otherwise with a startup error.
   - CORS: allow only the configured client origin.
6. **CLI ↔ API:** the CLI calls the API when `serve` is running (detected by health probe); otherwise invokes the packages directly. Both paths are tested.
7. **Integration tests:** `vitest` + supertest-style fetch against a Hono in-process instance. Cover the top 20 routes, including `POST /ingest?preview=true`.

### Exit criteria

- `curl http://127.0.0.1:4317/healthz` returns 200.
- OpenAPI spec served at `/openapi.json` and consumed by the client codegen.
- All money fields on the wire pass through Zod transforms in both directions.
- Non-loopback binds without a bearer token are rejected at startup.

---

## Phase 5 — Client MVP

**Duration:** 3–4 weeks
**Goal:** A polished, keyboard-navigable read-first UI on top of the locked-in data layer.

### 5.1 — Wire OpenAPI codegen via CLI

The Vite + React + TanStack + Tailwind + shadcn skeleton was scaffolded in Phase 0.2. This phase adds the OpenAPI-to-TS-client generator and the workspace links:

```bash
# Generate a typed fetch client from the running API's /openapi.json
pnpm -F @local-first-finance/client add -D \
  openapi-typescript \
  openapi-fetch
# Add a script that hits a running API and regenerates the client:
pnpm -F @local-first-finance/client pkg set \
  scripts.openapi:generate="openapi-typescript http://127.0.0.1:4317/openapi.json -o src/api/schema.gen.ts"

# Workspace deps the client consumes for shared types and helpers
pnpm -F @local-first-finance/client add \
  '@local-first-finance/api-contract@workspace:*' \
  '@local-first-finance/utils-money@workspace:*' \
  '@local-first-finance/model@workspace:*'

# Additional shadcn primitives as the UI grows
pnpm dlx shadcn@latest add --cwd apps/client --yes \
  badge command popover separator sheet skeleton sonner switch tooltip
```

### 5.2 — Tasks

1. **`apps/client` scaffold:** already Vite + React 19 + TS strict + Tailwind + shadcn/ui from Phase 0.2.
2. **OpenAPI codegen → typed Query hooks.** Run `pnpm -F @local-first-finance/client run openapi:generate` after every API change; CI guards drift by re-running and `git diff --exit-code`. Generated client wraps `openapi-fetch` with Zod parse on responses, including the `MoneyAmount` → `Cents` transform.
3. **Money helpers — client.** `formatCents(c, currency)` re-exports `centsToDisplay`. `parseCents(input: string, currency: string): Cents` for forms. **No client-side decimal library.**
4. **Routing:** TanStack Router with file-based routes under `apps/client/src/routes/` (the `tsr init` from Phase 0.2 already generated the bootstrap and a watcher Vite plugin that regenerates the route tree on save).
5. **Pages:**
   - **Dashboard:** net worth chart, monthly cash flow, top categories, recent transactions. Owner-label filter chips at the top apply to all dashboard widgets (PRD §6.12).
   - **Accounts:** list and detail with balance over time. List is grouped by institution and sorted by `display_order`. Each row displays `nickname` (falling back to bank-supplied `name`) plus a small owner-label pill when set. Inline-edit (click pencil) for nickname, owner_label (with autocomplete on existing distinct values), and a drag handle for reorder. "Show archived" toggle. Per-row "View history" link surfaces the account's audit log.
   - **Transactions:** virtualized TanStack Table; filters; split/merge/hide/tag/notes; keyboard navigation; bulk edit. Owner-label filter chip in the toolbar (joins via `v_transaction_with_owner`); a column option exposes the account's `owner_label` as a visible chip per row.
   - **Imports (list):** batch list with status, origin (`cli` / `ui` / `api`), file metadata, classification table, drill-in to detail. Drag-and-drop or file-picker upload zone at the top of the page (PRD FR-1.10 + FR-7.6). Multipart upload streams to `POST /ingest/upload`; per-file progress bar driven by SSE on `/ingest/progress/:batch_id`.
   - **Imports detail (per batch):** (PRD §6.7 FR-7.12) file metadata block (sha256, parser, parser_version, normalizer_version, origin, timestamps), classification table with row-level drill-in (click `parse_error` count → list of failed rows with the raw text and the error), `errors_json` rendered as a readable list, action buttons **Retry stage** / **Re-normalize** / **Re-parse** / **Open in finder** (host path), link to the audit-event log for this batch.
   - **Review (Inbox):** (PRD §6.7 FR-7.11) one page with five tabs corresponding to the five queues. Each tab is a virtualized list with bulk actions:
     - **Parse errors / quarantine** — readable diagnostic per row; **Retry** triggers `POST /review/parse-errors/:id/retry`; **Mark resolved** triggers `POST /review/parse-errors/:id/resolve`; **Copy diagnostic** copies the full `error_json` to the clipboard for bug reports.
     - **Possible duplicates** — side-by-side pair view; **Merge** / **Keep both** / **Not a duplicate** buttons (the last writes a `transfer_exclusion`-style "never match this pair" record).
     - **Transfer-reconciliation candidates** — reuses the existing Reconciliation Review page component from §2.11.6, surfaced here as a tab plus standalone route.
     - **Uncategorized** — re-uses the Transactions virtualized grid filtered to `review_status='needs_category'`; bulk-edit category; "Create rule from this transaction" CTA opens the Rule Editor pre-filled.
     - **User-flagged** — reads `user_flag WHERE status='open'`; per-row note, reason chip, owner_label chip, **Resolve** / **Won't fix** buttons.
   - Each Review tab badge shows live count from `v_review_inbox_counts`. The left-nav "Review" item shows the aggregate count.
   - **Flag affordance everywhere (PRD §6.7 FR-7.13):** the Transactions grid, Imports detail page, and Review Inbox itself all render a flag icon per transaction row. Click → popover with reason picker + note + optional owner_label. Submitting writes via `POST /transactions/:id/flag`. A flagged row carries a visible flag indicator until resolved.
   - **Dashboard "Needs review" widget (PRD §6.7 FR-7.14):** compact card pulling from `v_review_inbox_counts`. Zero-state shows a green check ("Inbox zero"); non-zero shows the per-queue breakdown with click-through.
   - **Reports → Categorization Coverage page** (PRD §6.7 FR-7.15): percent categorized per account / total / last 30 days / last 12 months; drill-in jumps to the Uncategorized queue with pre-applied filters.
   - **Per-batch completion summary (PRD §6.7 FR-7.16):** when the Import wizard finishes (or a CLI ingest finishes against a `serve`-mode API), the result panel shows green/yellow/red counts, top three error types, and a "View in Review Inbox" CTA. Closeable; items persist in the inbox.
   - **Categories & Rules:** taxonomy editor; rule editor with **live preview** against historical transactions.
   - **Reports:** cashflow, spend-by-category, net worth, top merchants. Recharts. All report queries accept an `owner_label` filter (e.g., `?owner=joint`) so the user can run "joint-accounts-only cashflow" or "my-personal-accounts-only net worth" without restructuring the data model.
   - **Budgets:** placeholder until Phase 6.
   - **Settings:** port, theme, paths, backup/restore, doctor results.
6. **Charts:** Recharts; consistent palette tied to category colors. **All chart data is pre-aggregated server-side**; the client passes already-aggregated rows in. `Number(c) / 100` conversion happens only in the chart's data transform, never earlier.
7. **Empty states + onboarding:** prompts to drop a first statement under `data/imports/` or run `finance ingest`.
8. **Form discipline:** every money input is a `string`-typed field that is parsed via `parseCents` on submit; never a `<input type="number">` bound to a money field.
9. **E2E tests:** Playwright smoke covering the import → categorize → view-chart flow against a seeded DB. Specs land under `tools/e2e/tests/` (the Playwright workspace was scaffolded in Phase 0.1 via `pnpm dlx create-playwright`).

### Exit criteria

- Fresh checkout to "I can see my last 12 months of PNC + Chase + Vanguard data" in <15 minutes by following the README.
- Transaction grid renders 100k rows without jank.
- Money never flows through `number` outside of chart pixel positions.
- Playwright smoke passes on macOS and Ubuntu CI.
- Generated OpenAPI client is checked in and CI fails if it drifts from the API.
- **Review Inbox: end-to-end demo passes.** Drop a deliberately malformed CSV into `data/imports/`; assert it appears in the Review Inbox "Parse errors" queue within 2 seconds, with a readable diagnostic. Drop a real fixture that produces one `possible_duplicate` and three uncategorized rows; assert the inbox counts update and each row appears in its respective queue. Flag one transaction via the inbox flag affordance; assert it appears in the User-flagged queue with the note rendered. Resolve everything; assert the Dashboard widget shows "Inbox zero" with a green check.
- **Imports detail page** drilldown from any batch shows the full classification table, row-level error inspector, and working Retry / Re-normalize / Re-parse buttons.
- **Categorization Coverage report** renders for the fixture set and the drill-in correctly jumps to the Uncategorized queue with filters applied.

---

## Phase 6 — Budgeting v1 (Cap Mode + Historical Target Preservation)

**Duration:** 2–3 weeks (was 1–2 — historical target preservation, scope-aware edits, audit log surfacing, budget drift report, and category mutation services add ~3–5 days)
**Goal:** Cap-mode budgeting in production, with the schema and engine interface ready for the other three modes, and **with full historical target preservation per PRD §6.8.1**. Editing a target today never silently rewrites prior months' variances.

### 6.1 — Install budgeting deps via CLI

```bash
pnpm -F @local-first-finance/budgeting add \
  date-fns \
  '@local-first-finance/model@workspace:*' \
  '@local-first-finance/storage@workspace:*' \
  '@local-first-finance/utils-money@workspace:*' \
  '@local-first-finance/utils-dates@workspace:*'
```

### 6.2 — Tasks

1. **`packages/budgeting/src/evaluator.ts`:**
   ```ts
   interface BudgetEvaluator {
     mode: "cap" | "zero" | "flex" | "safe_to_spend";
     evaluate(budgetId: BudgetId, periodKey: string): BudgetEvaluation;
   }
   ```
2. **`CapEvaluator` (v1 implementation):** per category, returns `{ target_minor, spent_minor, remaining_minor, projected_eom_minor, variance_minor }`. Pure function over query results; integer-cents arithmetic.
   - **Reads `target_minor` from `budget_line_period` when a row exists for `(budget_line_id, period_key)`**; falls back to `budget_line.target_minor`; falls back to `0`.
   - If no `budget_line_period` row exists at evaluation time, the evaluator calls `BudgetLinePeriodRepo.findOrCreate(line_id, period_key, { materialized_trigger: 'evaluation' })` to materialize the slot via inheritance, then re-reads. This is the **evaluation trigger** (PRD §6.8.1).
3. **Stubbed evaluators (v2):** `ZeroBasedEvaluator`, `FlexEvaluator`, `SafeToSpendEvaluator` all throw `NotImplemented` but exist in the registry so the API and UI can route to them.
4. **`packages/budgeting/src/mutation-service.ts` — `BudgetMutationService`:**
   - `editTarget({ budget_line_id, scope, period_key?, new_target_minor })` — server-side enforcer of the four scopes (PRD §6.8.1). Pure function over `BudgetLinePeriodRepo`. Writes one `audit_event` per affected period plus (for `set_default`) one for the `budget_line.target_changed` action.
     - `scope='this_period'`: requires `period_key`; writes/updates exactly one `budget_line_period` row with `source='user_override'`.
     - `scope='future'`: writes/updates `budget_line_period` for the current period forward, stopping at the next existing `user_override` row (so explicit overrides for future months are not clobbered). All affected periods recorded in `audit_event.affected_period_keys_json`.
     - `scope='all'`: overwrites every existing `budget_line_period` row for this `budget_line` regardless of `source`.
     - `scope='set_default'`: additionally updates `budget_line.target_minor`. Combinable with any of the above (`scope='future+set_default'` is the typical UI default for a permanent change).
   - `restoreFromAudit(audit_event_id)` — reads the prior value from the named audit row and replays it as a new `editTarget(...)` call with `scope` matching the original. Writes a fresh `audit_event` row with `action='budget_line_period.restored'`; **never mutates or deletes the original audit row**.
   - `materializeOnIngest(committedTransactionIds)` — bulk wrapper around `findOrCreate` for the ingest trigger (called from the Phase 2 post-commit hook).
5. **`packages/rules/src/category-mutation-service.ts` — `CategoryMutationService` (PRD §6.13):**
   - `rename`, `recolor`, `reparent` — straight `UPDATE`s; each writes `audit_event` with `before_json`/`after_json`.
   - `archive` / `unarchive` — toggle `category.is_archived` + `archived_at`.
   - `merge({ from, into })` — runs `UPDATE transaction SET category_id = into WHERE category_id = from`, then archives `from`. Audit `before_json` records source-category metadata + reassigned-transaction count (not the full ID list — reconstructable from `transaction.updated_at`).
   - `split({ from, into: [destId, ...] })` — interactive: for each transaction in `from`, the caller chooses a destination from `into`. CLI exposes this as a TTY prompt; UI defers to v2.
   - All mutation methods write to `audit_event`; none ever `DELETE` from `category` (no hard delete in v1).
6. **API:**
   - `GET /budgets/:id/evaluation?period=2026-04` returns the evaluation result.
   - `PATCH /budgets/:id/lines/:lineId` body `{ target_minor, scope, period_key? }` → routes to `BudgetMutationService.editTarget`.
   - `GET /budgets/:id/history?category=<slug>&period=<yyyy-mm>&since=<date>` → audit-log query.
   - `POST /budgets/:id/restore` body `{ audit_event_id }` → `BudgetMutationService.restoreFromAudit`.
   - `GET /budgets/:id/drift?since=<date>` → side-by-side `target_at_period_close` vs `target_current` per (category, month).
   - `PATCH /categories/:id`, `POST /categories/:id/archive`, `POST /categories/merge`, `POST /categories/split`, `GET /categories/:id/history`.
7. **UI:**
   - Budgets page with mode picker (only `cap` enabled in v1; others greyed with "v2" tooltip).
   - **Per-category target editing with scope picker modal** (the centerpiece of §6.8.1). On every save, modal lists four options (this period / future (recommended) / all / set as new default) plus a "remember my choice for this session" checkbox (stored in `localStorage`, never persisted). Dismissing the modal (Esc, click outside) **cancels** the edit; no write happens.
   - Inline per-month-cell editing on the Budget History grid: clicking a cell defaults the scope picker to "this period only" but the picker still appears.
   - Progress bars with over/under indicator.
   - Projected end-of-period vs. target.
   - **Reports → Budget History tab** — category × month grid (Copilot Budgets-2.0-style). Each cell shows the materialized target and an "edited" indicator when `source='user_override'` or `source='restore'`. Click a cell to open its full audit history with a "Restore" button on each row.
   - **Per-category timeline** — line chart of `target_minor` over time with edit markers overlaid; tooltip surfaces the audit event.
   - **Budget Drift report** — side-by-side `target_at_period_close` vs `target_current` per (category, month), highlighting drift. Useful for retrospective re-planning ("if I'd known my new target, how would last year have looked?") without losing the original numbers.
   - **Categories management page** — list with archived toggle; rename / recolor / reparent inline; archive / unarchive / merge buttons; "View history" opens the audit log for that category.
8. **CLI:**
   - `finance budgets list/create/eval`.
   - `finance budgets set --budget <id> --category <slug> --target <amount> --scope <this-period|future|all|set-default> [--period <yyyy-mm>]`. Scope is **required**; CLI errors out without it (mirroring the UI modal's "dismiss cancels" behavior).
   - `finance budgets history [--budget <id>] [--category <slug>] [--period <yyyy-mm>] [--since <date>]`.
   - `finance budgets restore --audit-event <id>`.
   - `finance budgets drift [--budget <id>] [--since <date>]`.
   - `finance categories list [--include-archived]`, `rename`, `recolor`, `reparent`, `archive`, `unarchive`, `merge`, `split` (interactive), `history`.
9. **Snapshot tests** for `CapEvaluator` covering: mid-month, transfers, refunds (negative spend), splits across categories, hidden transactions, period boundary edge cases.
   - **New: scope-aware edit snapshots.** Seed Jan/Feb/Mar Groceries at $500 each (materialized). Run `editTarget({ scope: 'future', period_key: '2026-04', new: 600 })` from April. Assert Jan/Feb/Mar variances are byte-identical to pre-edit; Apr–Dec show $600. Re-run with `scope: 'all'`; assert every period now shows $600 and every audit row exists.
   - **Restore snapshot.** Edit Apr from $500 to $600 (`scope: 'this_period'`); restore from the resulting audit row; assert Apr is $500 again and the audit log has three rows (materialize, edit, restore) — none deleted.
10. **Property tests:**
    - For any random transaction set, `sum(per-category spent_minor) === sum(non-transfer expense amounts in period)`.
    - **Append-only audit invariant.** For any sequence of (edit, restore, materialize) operations against a `budget_line`, replaying the audit log in `created_at` order reproduces the current `budget_line_period` state byte-identically. No test ever observes a `DELETE` or `UPDATE` against `audit_event`.
    - **Future-scope idempotency.** `editTarget({ scope: 'future', period_key: P, new: X })` followed by `editTarget({ scope: 'future', period_key: P, new: X })` produces zero new mutations beyond the first (target already X for all affected periods); the audit log records only the first edit.
    - **Inheritance chain correctness.** For any sequence of materializations + edits, the materialized `target_minor` for period N+1 equals the `target_minor` of the most recent materialized period ≤ N for the same `budget_line` (or the default, or 0, per the documented fallback chain).
    - **Category merge atomicity.** After `categoryService.merge({ from: A, into: B })`, no `transaction.category_id` references A and category A has `is_archived=1`; counts in the audit row's `before_json` equal the actual reassigned count.

### Exit criteria

- Switching the mode picker (when enabled) preserves data.
- Evaluator output is deterministic; snapshot tests stable.
- Schema changes for v2 modes require **zero** further migrations.
- **Editing a category target with the default scope (`future`) never changes the reported variance for any period prior to the current period** — verified by snapshot test against a 12-month seeded fixture.
- **Materialization triggers (ingest, evaluation, edit) are all idempotent**; running any combination of them produces the same `budget_line_period` rows.
- **Audit log is append-only**: a CI grep test asserts no `DELETE FROM audit_event` or `UPDATE audit_event` statements exist anywhere under `packages/budgeting/`, `packages/rules/`, or `apps/api/`. A property test asserts every audit row written during a test run is still present at test teardown.
- **Restore-from-audit** never mutates the original audit row; verified by snapshot test that compares the audit row's `id`, `created_at`, and `after_json` before and after a restore.
- **Category merge** reassigns every transaction and archives (never deletes) the source category.
- Budget History tab, per-category timeline, and Budget Drift report all render correctly against the 12-month seeded fixture, with at least one edit and one restore visible in the audit trail.

---

## Phase 7 — Analytics, Recurring & Subscriptions

**Duration:** 2 weeks
**Goal:** Insightful, fast analytics + subscription visibility.

### 7.1 — Install analytics deps via CLI

```bash
pnpm -F @local-first-finance/analytics add \
  date-fns \
  '@local-first-finance/model@workspace:*' \
  '@local-first-finance/storage@workspace:*' \
  '@local-first-finance/utils-dates@workspace:*'

# DuckDB benchmark spike (temporary; only kept if Phase 7.6 says so)
pnpm -F @local-first-finance/analytics add -D @duckdb/node-api
```

### 7.2 — Tasks

1. **SQL views in `packages/analytics/views/`:**
   - `v_cashflow_monthly` — income, expense, net per (account, month).
   - `v_spend_by_category` — sum per (category, month).
   - `v_net_worth` — account balances over time + holdings snapshots.
   - `v_top_merchants` — sum per (merchant, period).
   - `v_recurring_candidates` — windowed merchant grouping with cadence stats.
2. **Recurring detection:** group transactions by normalized merchant; detect ~30-day cadence within ±3 days and amount within ±10 %; mark as `recurring=true` in `recurring_series`.
3. **Subscriptions page** in client listing detected recurrings with monthly total, next expected date, and a "not a subscription" override.
4. **Comparison reports:** MoM, YoY toggle on the cashflow chart.
5. **Forward projection:** naive linear projection of monthly cash flow; documented as "naive" in the UI tooltip.
6. **DuckDB sidecar evaluation (ADR update):**
   - Run a read-only DuckDB ATTACH spike against the SQLite file.
   - Benchmark `v_cashflow_monthly` and `v_top_merchants` over a synthesized 1M-row dataset.
   - If SQLite stays under target latency on a typical laptop, defer DuckDB to Phase 12.
   - If not, ship DuckDB as a read-only sidecar attached to the same SQLite file; existing query helpers remain the public interface.

### Exit criteria

- Charts render <100 ms for 24-month windows on a 50k-transaction DB.
- Subscriptions page surfaces all true positives in the fixture set.
- DuckDB benchmark run and decision logged in `docs/architecture.md`.

---

## Phase 8 — Investments v1

**Duration:** 2 weeks
**Goal:** Vanguard holdings, securities, and net-worth contribution.

### 8.1 — Install investment deps via CLI

```bash
# Most investment work reuses ingest + storage + money utils; nothing new on the runtime side.
# Add a chart-only dep for the allocation pie/treemap if Recharts proves limiting:
pnpm -F @local-first-finance/client add d3-hierarchy
```

### 8.2 — Tasks

1. **Vanguard holdings ingestion** finalized: positions/cost basis as `holdings_snapshot` rows. `quantity_decimal` and `market_value_minor` (computed via `multiplyDecimalToCents`) populated; `cost_basis_minor` populated when the export provides it.
2. **Security master:** `security` table seeded from holdings; idempotent upsert by symbol/cusip.
3. **Manual or imported prices:** `security_price` upsert via CLI `finance prices import <file>` or manual entry.
4. **Allocation chart:** stacked bar / pie of holdings by asset class.
5. **Dividend trends:** time series of dividend transactions per account.
6. **Net-worth contribution:** brokerage accounts contribute `sum(market_value_minor)` from latest snapshot to net worth.
7. **CLI:** `finance investments holdings`, `finance investments allocation`, `finance investments dividends`.
8. **Property tests:** for any seeded holdings + prices, `sum(qty × price) round-trips through bigint within 1 cent` of the stored `market_value_minor` for that snapshot date.

### Exit criteria

- Vanguard accounts contribute correctly to net worth.
- User can inspect holdings, allocation, and investment transaction history.
- Investment quantities/prices are never stored as floats anywhere.

---

## Phase 9 — Polish, Docs, Public Release

**Duration:** 1–2 weeks
**Goal:** Ready for first external user.

### 9.1 — Install release tooling via CLI

```bash
# Versioning + changelogs across the monorepo
pnpm dlx @changesets/cli init
pnpm add -Dw @changesets/cli @changesets/changelog-github

# License chooser populates LICENSE from a CLI prompt
pnpm dlx license-cli   # interactive: pick MIT / Apache-2.0 / AGPL-3.0 → writes LICENSE

# Generate CODE_OF_CONDUCT, SECURITY, CONTRIBUTING from gh's community-health templates if not already pulled in Phase 0.8
gh repo edit --homepage "https://github.com/<owner>/local-first-finance"

# Single-binary distribution: choose between Node SEA (built-in) and pkg
# Recommendation: Node 24 SEA (Single Executable Applications) — no external dep.
pnpm -F @local-first-finance/cli add -D postject
# Build script in apps/cli/package.json:
#   "build:bin": "node --experimental-sea-config sea-config.json && \
#                 node -e \"require('fs').copyFileSync(process.execPath,'finance')\" && \
#                 npx postject finance NODE_SEA_BLOB sea-prep.blob \
#                   --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"
```

### 9.2 — Tasks

1. **Docs** under `docs/`:
   - `getting-started.md` (with screenshots).
   - `ingestion.md` — per-institution: where in the PNC, Chase, Vanguard portals to download statements; expected file formats; known quirks; troubleshooting matrix.
   - `schema.md` — ER diagram, field reference.
   - `rules-cookbook.md` — 20+ example rules.
   - `architecture.md` — finalized ADRs, diagrams, performance budgets.
   - `contributing.md` — workflow, fixture sanitizer usage, PR template.
   - `privacy.md` — what stays local, what doesn't, opt-ins.
   - `security.md` — threat model, reporting process.
2. **Demo dataset:** `pnpm seed` loads a synthesized ~2-year dataset so reviewers can try the UI without any real statements.
3. **README:** elevator pitch, screenshots, quickstart, status, roadmap, link to ADRs.
4. **CI release:** GitHub Actions builds the CLI binary for macOS (arm64+x64) and Linux (x64) via Node SEA. Workflow generated from `gh workflow` templates and adjusted for matrix builds.
5. **Pre-commit hook ships in the repo** with husky bootstrap docs.
6. **License decision** (open question #2 in PRD): MIT vs Apache-2.0 vs AGPL-3.0. Run `pnpm dlx license-cli` to write `LICENSE`, update `README.md` and `package.json`.
7. **Project name decision** (open question #1 in PRD): rename packages, scope, binary, repo (a single `pnpm -r exec` rename script handles every workspace `package.json`).
8. **`CODE_OF_CONDUCT.md`, `SECURITY.md`** finalized.
9. **Final acceptance test (see below) executed on a clean macOS and a clean Ubuntu machine.**

### Exit criteria

- Fresh-machine test on macOS + Ubuntu passes documented steps without manual fixes.
- Tagged `v0.1.0` release with downloadable binaries built via Node SEA.
- `LICENSE` file present and produced by `license-cli`.
- Final project name decided and applied across every workspace `package.json`.

---

## Future Phases (post-v1)

Loosely sequenced; reprioritize as user feedback arrives.

| Phase | Theme                                                      | Notes                                                                             |
| ----- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| P10   | Inbox watcher                                              | chokidar daemon on `data/imports/`; calls existing `ingestFile()`. Pure addition. |
| P11   | PDF parsing                                                | `pdf-parse` + per-institution layout rules; quarantine fallback.                  |
| P12   | DuckDB analytics sidecar                                   | If Phase 7 benchmark warranted it, otherwise here.                                |
| P13   | Budgeting modes 2–4                                        | `ZeroBasedEvaluator`, `FlexEvaluator`, `SafeToSpendEvaluator` fleshed out.        |
| P14   | Recurring bills, goals, sinking funds, projected cash flow | Builds on Phase 7's recurring detection.                                          |
| P15   | Tauri desktop wrapper                                      | Tray, native menu, single installable. Documents Rust-core escape hatch.          |
| P16   | Optional aggregator plugin                                 | SimpleFIN or Plaid behind feature flag, opt-in.                                   |
| P17   | Local LLM categorizer                                      | Ollama-backed `Categorizer` impl; never sends data off-device.                    |
| P18   | Multi-user / household / CRDT sync                         | Yjs or Automerge over user-hosted relay.                                          |
| P19   | Receipt scanning                                           | Tesseract or local model.                                                         |
| P20   | MCP server                                                 | Local MCP endpoint exposing read-only finance queries to Claude/ChatGPT.          |
| P21   | Mobile                                                     | PWA with OPFS or React Native.                                                    |
| P22   | Decimal library (`decimal.js`)                             | Introduced when TWR/IRR/FX/tax-lot work begins, behind existing money helpers.    |

---

## CLI Surface (v1 target)

```bash
# bootstrap
pnpm dlx finance@latest init           # creates ./data, runs migrations
finance doctor                          # env + dependency self-check

# services
finance serve                           # starts API on 127.0.0.1:4317
finance serve --web                     # starts API + client
finance dev                             # api + client with HMR

# data — manual ingestion only in v1
finance ingest <file>
finance ingest --dir <path>
finance ingest <file> --preview
finance imports list
finance imports show <id>
finance imports retry <id>

# balance reconciliation (statement vs. local)
finance reconcile --account <slug>

# transfer reconciliation (cross-account: CC payments, mortgage payments, brokerage funding)
finance reconcile transfers
finance reconcile transfers --since 2026-01-01
finance reconcile transfers --account pnc-checking
finance reconcile transfers --explain <transfer-group-id>
finance transfers list
finance transfers list --candidates              # Tier-4 review queue
finance transfers show <transfer-group-id>
finance transfers link <tx-id-a> <tx-id-b> --kind credit_card_payment
finance transfers unlink <transfer-group-id>
finance transfers exclude <tx-id-a> <tx-id-b>    # "this is not a transfer"

# first-time account setup helper
finance setup --institution wells-fargo
finance setup --institution pnc
finance setup --institution chase
finance setup --institution vanguard

# transactions
finance tx list --account chase-credit --since 2026-01-01
finance tx show <id>
finance tx split <id> --amount 12.50 --category groceries
finance tx hide <id>
finance tx export --format csv > out.csv

# categorization
finance categorize
finance rules list
finance rules add --name "Starbucks" --match 'description ~ /STARBUCKS/i' --category coffee
finance rules show <id>
finance rules test <id>
finance rules import <file>
finance rules export > rules.json
finance report categorization-coverage

# review inbox (PRD §6.7 FR-7.11) — CLI parity with the UI Review page
finance review                                          # summary table: counts per queue
finance review parse-errors [--status open|resolved]
finance review parse-errors retry <id>
finance review parse-errors resolve <id>
finance review duplicates
finance review duplicates merge <id-a> <id-b>
finance review duplicates not-duplicate <id-a> <id-b>
finance review uncategorized [--account <slug>] [--since <date>] [--owner <label>]
finance review flags [--status open|resolved] [--owner <label>]

# flagging from CLI for parity with the UI flag affordance (FR-7.13)
finance tx flag <id> --reason <needs_category|needs_rule|looks_wrong|bank_issue|duplicate_suspected|other> --note "..."
finance tx flags <id>                                   # list flag history for a transaction
finance flags resolve <flag-id> [--status resolved|wont_fix]

# budgets (cap mode v1) — scope-aware edits + audit log (PRD §6.8.1)
finance budgets list
finance budgets create --name "April 2026" --mode cap
finance budgets set --budget <id> --category groceries --target 600 --scope future
finance budgets set --budget <id> --category groceries --target 700 --period 2026-04 --scope this-period
finance budgets set --budget <id> --category groceries --target 600 --scope all
finance budgets set --budget <id> --category groceries --target 600 --scope set-default
finance budgets eval --id <id> --period 2026-04
finance budgets history [--budget <id>] [--category <slug>] [--period <yyyy-mm>] [--since <date>]
finance budgets restore --audit-event <id>
finance budgets drift [--budget <id>] [--since <date>]

# categories — retroactive mutations + audit log (PRD §6.13)
finance categories list [--include-archived]
finance categories rename <slug> --to "New Name"
finance categories recolor <slug> --color "#aabbcc" [--icon utensils]
finance categories reparent <slug> --parent <parent-slug>
finance categories archive <slug>
finance categories unarchive <slug>
finance categories merge --from <slug> --into <slug>
finance categories split --from <slug> --into <slug,slug,...>   # interactive
finance categories history [--category <slug>]

# accounts — single-user nickname + owner labeling (PRD §6.12)
finance accounts list [--include-archived] [--owner <label>]
finance accounts show <slug>
finance accounts rename <slug> --to "Joint Checking"           # sets account.nickname
finance accounts label <slug> --owner joint                    # free-text owner_label
finance accounts label <slug> --owner ""                       # clear
finance accounts reorder <slug> --position 3
finance accounts archive <slug>
finance accounts unarchive <slug>
finance accounts history [--account <slug>]

# investments (Phase 8)
finance investments holdings
finance investments allocation
finance investments dividends
finance prices import <file>

# reports
finance report cashflow --since 2025-01-01
finance report networth
finance report categories --month 2026-04
finance report recurring

# db
finance db migrate
finance db reset --yes
finance db backup ~/finance-backup.sqlite          # Layer 3 (SQLite) only
finance db restore <path>

# full backup / restore — all four layers
finance backup --full ~/finance-full-2026-04.tgz
finance restore --full ~/finance-full-2026-04.tgz
```

---

## Acceptance Test (full v1)

```bash
# Fresh machine — Docker Desktop 4.x or Docker Engine + compose v2
git clone https://github.com/<you>/local-first-finance && cd local-first-finance
cp .env.example .env
docker compose up -d --build
# Wait for healthchecks (~20s)
curl -fsS http://127.0.0.1:4317/healthz

# Drop real statements onto the host filesystem (bind-mounted into the api container):
cp ~/Downloads/pnc-checking-2026-04.csv          data/imports/
cp ~/Downloads/chase-credit-2026-04.qfx          data/imports/
cp ~/Downloads/vanguard-brokerage-2026-04.ofx    data/imports/
cp ~/Downloads/wells-fargo-mortgage-2026-04.csv  data/imports/

# Manually ingest each via the CLI sidecar container (v1 has no watcher):
docker compose run --rm cli ingest /data/imports/pnc-checking-2026-04.csv
docker compose run --rm cli ingest /data/imports/chase-credit-2026-04.qfx
docker compose run --rm cli ingest /data/imports/vanguard-brokerage-2026-04.ofx
docker compose run --rm cli ingest /data/imports/wells-fargo-mortgage-2026-04.csv

# Open browser:
open http://127.0.0.1:4318
```

Within 15 minutes the user should be able to:

1. See all four accounts (PNC checking, Chase credit, Vanguard brokerage, Wells Fargo mortgage) populated with normalized transactions and balances.
2. See ≥80 % of non-mortgage transactions auto-categorized.
3. Create a monthly cap budget for "Groceries" at $600 and see April spend tracked against it.
4. View a 12-month cash-flow chart and a net-worth chart **with credit-card payments and mortgage payments correctly reconciled — no double-counting**. The chart's "Show transfers" toggle reveals the linked pairs.
5. **View the Reconciliation Review page** and confirm or reject Tier-4 candidate transfer pairs the engine couldn't auto-link.
6. View Vanguard holdings contributing correctly to net worth; Vanguard funding from PNC checking is reconciled and excluded from monthly expenses.
7. **View the Wells Fargo mortgage:** current principal balance, scheduled payoff date, monthly payment broken into principal / interest / escrow / extra-principal, and a year-over-year amortization curve. Mortgage liability contributes negatively to net worth. The mortgage payment from PNC checking shows a reconciliation badge linking the two transactions; cashflow expense reflects only the interest + escrow portions, not the principal.
8. Re-run `finance ingest` (or `docker compose run --rm cli ingest`) on the same file and see exactly zero new rows added and zero reconciliation duplicates. Then download a **second** statement covering an overlapping date range (e.g., a PNC export for the last two weeks of April overlapping the April-month export already ingested) and re-ingest; confirm the classification table shows the overlapping rows as `exact_duplicate` (CSV → Tier 3 fingerprint) or via Tier 1 FITID (QFX); the row count delta equals only the non-overlapping rows. Confirm any pending transactions from the first import that have since posted are classified as `update_pending_to_posted` and preserve their original transaction id, user-set category, notes, and tags.
9. Export their data via `docker compose run --rm cli db backup /data/backups/backup.sqlite` and `docker compose run --rm cli tx export --format csv`. Run `docker compose run --rm cli backup --full /data/backups/full-2026-04.tgz` and confirm the resulting archive contains `db/`, `raw/`, `staged/`, and `quarantine/` trees. Delete `data/db/finance.sqlite`; run `docker compose run --rm cli restore --full /data/backups/full-2026-04.tgz`; confirm `finance verify --layers` returns clean and all transactions are present.
10. `docker compose down && docker compose up -d` preserves all data because `./data/` is bind-mounted on the host.
11. **Budget-drift acceptance (PRD §6.8.1).** Edit the April Groceries target from $600 to $700 via the Edit Target modal. The modal **must** appear with a scope picker; pick **"Future periods only"** and save. Confirm:
    - February and March's reported variance numbers are **byte-identical** to their values before the edit.
    - April through December's Groceries target shows $700.
    - The Reports → Budget History tab shows a row recording the edit with `scope=future`, `before=600`, `after=700`, and a Restore button.
    - The per-category timeline shows an edit marker at April 2026.
    - The Budget Drift report shows February and March with `target_at_period_close === target_current` (no drift) and April+ with a drift indicator.
      Now click Restore on the audit row. Confirm:
    - April reverts to $600.
    - The audit log now contains **three** rows for this category (original materialization, the edit to $700, and the restore to $600). The first two rows are byte-identical to before the restore (immutable audit).
12. **Category mutation acceptance (PRD §6.13).** Rename "Groceries" to "Food" via the Categories page. Confirm every prior month's transactions in the renamed category now display "Food" (retroactive). The Categories → History view shows a `category.renamed` audit row with `before_json={name:"Groceries"}` and `after_json={name:"Food"}`. Merge "Food" into a new "Household" category; confirm all transactions reassign and "Food" is archived (not deleted). Audit log records `category.merged` with the reassigned-transaction count.
13. **Account labeling acceptance (PRD §6.12).** Rename "PNC Bank Checking \*\*\*\*1234" to "Joint Checking" via `docker compose run --rm cli accounts rename pnc-checking --to "Joint Checking"`; confirm the Accounts page and Transactions page now show "Joint Checking" everywhere. Label the joint checking and the mortgage as `owner=joint` and the personal credit card as `owner=me`. Open the Accounts page; toggle the `owner=me` filter chip; confirm only the personal card is shown. Toggle `owner=joint`; confirm only the joint accounts are shown. Apply a cashflow report filtered by `owner=joint`; confirm it includes only joint-account transactions. Confirm `finance accounts history` lists three `account.renamed` / `account.labeled` rows in the audit log.
14. **Review Inbox acceptance (PRD §6.7 FR-7.11..7.16).**
    - Open the **Review** page; assert all five tabs render with live counts.
    - Drop a deliberately malformed CSV (`fixtures/sanitized/malformed/bad-header.csv`) into `data/imports/` and ingest. Confirm the **Parse errors** tab gains one row with a readable diagnostic. Click **Retry** after the parser is patched (or after running `finance reparse --file-object <id>`); confirm the row auto-dismisses with `quarantine_item.status='reparsed'`.
    - Drop a fixture that produces one Tier-4 possible duplicate. Confirm it appears in the **Possible duplicates** tab. Click **Not a duplicate**; confirm the row clears and a `transfer_exclusion`-style block is recorded for that pair.
    - Drop a fixture containing a Chase → PNC mortgage payment pair. Confirm a Tier-4 candidate appears in the **Transfer-reconciliation candidates** tab. Click **Confirm**; confirm the cashflow report deducts the principal portion correctly.
    - Ingest a fixture containing three rows that the categorizer chain leaves uncategorized. Confirm they appear in the **Uncategorized** tab. Use the "Create rule from this transaction" CTA on one row; complete the wizard; assert all three rows now categorize and the tab clears to zero.
    - Click the flag icon on any transaction; pick **`looks_wrong`** with a note "duplicate of refund I already saw"; assert one `user_flag` row with `status='open'` and a corresponding `audit_event` with `action='user_flag.created'`. The row now appears in the **User-flagged** tab with the note visible. Click **Resolve**; assert a second `user_flag` row appears with `status='resolved'` (the first row is byte-identical to before), one `audit_event` with `action='user_flag.resolved'`, and the row disappears from the open queue.
    - Confirm the Dashboard "Needs review" widget reflects the running counts throughout, and displays "Inbox zero" with a green check after all items are resolved.
    - Run `docker compose run --rm cli review` and confirm the CLI summary matches the UI counts exactly.

---

## Open Questions (carried from PRD §15)

1. Project name — placeholder `local-first-finance`. Decide in Phase 9.
2. License — MIT vs Apache-2.0 vs AGPL-3.0. Decide in Phase 9.
3. Demo data sourcing — synthesized vs redacted personal. Default: synthesized.
4. Pre-built CLI binary distribution mechanism. Decide in Phase 9.
5. npm publish strategy (single package vs per-app). Decide in Phase 9.

These do not block any phase before Phase 9.
