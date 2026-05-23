# PRD: Local-First Personal Finance App (Unified)

**Working name:** placeholder — `local-first-finance` (final name TBD)
**Document created:** 2026-05-23
**Author:** justin
**Status:** Draft v1 — pre-implementation
**Companion:** `opus-4-7-unified-implementation-plan.md`
**Sources unified:**

- `opus-4-7-locket-prd.md`
- `opus-4-7-locket-implementation-plan.md`
- `kimi-2-6-local-first-finance-PRD.md`
- `gpt-5-5-local-first-finance-prd.md`
- `gemini-3-1-local-first-mint-plan.md`

---

## 1. Vision

A local-first, open-source personal finance application that lets users ingest, normalize, categorize, analyze, and budget their financial life from raw bank, credit-card, and brokerage statements — without surrendering their data to a SaaS aggregator. It targets the gap left by Mint and the privacy/cost frustrations users report with Monarch, YNAB, Copilot, Simplifi, and Rocket Money: subscription creep, sync failures, opinionated single-mode budgeting, and data egress concerns.

The first institutions are **PNC Bank, Chase, Vanguard, and Wells Fargo** — covering the typical retail user's checking, credit-card, brokerage, and **mortgage/loan** footprint. PNC, Chase, and Vanguard expose CSV plus OFX/QFX/QBO statement exports. Wells Fargo is added specifically to cover mortgage accounts (loan tracking, principal/interest splits, escrow), with CSV/QFX export support for the Wells Fargo home-mortgage portal.

## 2. Strategic Positioning

The product combines the strongest patterns from modern Mint successors:

- **Mint:** broad account visibility, transaction history, budgets, trends, net worth, easy categorization.
- **Monarch Money:** household dashboards, rules, goals, investment visibility, hidden transactions, CSV import, privacy positioning.
- **Copilot Money:** polished review workflows, smart categorization, recurring charge detection, alerts, holdings, benchmarks.
- **YNAB:** zero-based / envelope budgeting discipline, debt-payoff workflows.
- **Quicken Simplifi:** spending plan, safe-to-spend, watchlists, recurring reminders, projected cash flow.
- **Empower:** investment-first dashboards, retirement analytics, allocation, fee awareness.
- **Rocket Money:** subscription detection, bill awareness.
- **Lunch Money:** rules engine, developer API, multi-currency, analytics.
- **Tiller:** spreadsheet-like transparency, exports, user control.
- **Actual Budget:** open-source, local-first, self-hosted sync potential, optional encryption.

### Primary differentiator

Not another cloud budgeting dashboard. **A transparent local ingestion and normalization engine that users can run, inspect, test, improve, and trust** — coupled with a polished React UI for the daily-driver experience.

## 3. Goals & Non-Goals

### 3.1 Goals (v1)

- **G1.** First-class ingestion for PNC Bank, Chase, Vanguard, and **Wells Fargo (mortgage/loan accounts)** from user-downloaded CSV, OFX, QFX, and QBO files.
- **G2.** Local-first storage with deterministic, idempotent ingestion (re-running an import never produces duplicates).
- **G3.** Normalized transaction, account, balance, and holding schema usable by analytics and budgeting without per-institution branching in the UI.
- **G4.** Rules-based categorization with a curated merchant dictionary, user overrides, and a pluggable `Categorizer` interface for future LLM/ML categorizers.
- **G5.** Read-first web UI (localhost) with charts (cash flow, net worth, spending trends) and category-cap budgeting in v1, with the schema and engine designed to support zero-based, flexible/rollover, and safe-to-spend modes later.
- **G6.** First-class CLI for power users — every UI action has a CLI equivalent for scripting and automation.
- **G7.** Open-source repo with clear `.gitignore`, defensive pre-commit hooks, no PII shipped, and reproducible local setup in <15 minutes.
- **G8.** Numeric correctness by construction: integer minor units (`bigint`) for currency, canonical decimal strings for investment quantities/prices, never floating-point money anywhere.

### 3.2 Non-Goals (v1)

- No Plaid/MX/Yodlee/SimpleFIN aggregator integration (door left open as a separate optional plugin).
- No mobile native app (browser-responsive UI only).
- No multi-user / household / partner sharing (CRDT design considered, not built). **v1 is single-user with single-login**, but the user can still organize household-style accounts via per-account nicknames, owner labels (`"me"`, `"spouse"`, `"joint"`, etc. — free-text tags, not user FKs), and display order. See §6.12. The `owner_label` string is the forward-compatible seam where v2 multi-user `household_member.id` FKs will plug in without data migration.
- No bill negotiation, subscription cancellation, or credit-score features (Rocket Money territory).
- No tax prep, financial advisory, or AI advisor (Origin territory).
- No real-time bank balance polling.
- No money movement, bill pay, or trading.
- No bank-credential storage or browser scraping.
- No PDF parsing in v1 (deferred to v2).
- No watcher/daemon in v1 (deferred to v2; v1 is manual `ingest` only, designed-for the watcher).
- No multi-currency in v1 (USD only; schema is currency-aware).

## 4. Personas

- **Power Pat** — software-engineer / FIRE-leaning; wants full data control, scripts the CLI, willing to download monthly statements.
- **Mint Refugee Morgan** — ex-Mint user with years of CSV history; needs robust historical import and Mint-style category caps.
- **Privacy-First Priya** — wants local-only storage, no credential sharing, clean exports, inspectable code.
- **Household Casey** — wants shared categories, recurring bills, safe-to-spend views; deferred to v2 (CRDT/sync).
- **Investor Ivan** — wants Vanguard transactions, holdings, allocation, dividends, and net-worth impact.
- **Homeowner Hana** — wants Wells Fargo mortgage statements ingested with each payment broken into principal / interest / escrow / extra-principal; wants a year-over-year amortization curve, escrow disbursement tracking, and accurate net-worth contribution as the principal pays down.
- **Open-Source Contributor Sam** — wants well-defined parser interfaces, sanitized fixtures, tests, and docs.

## 5. Competitive Feature Synthesis

| Capability                      | Mint had              | Modern apps add                                                | In v1?                                                                                                   |
| ------------------------------- | --------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Account aggregation             | Plaid-style auto-sync | Same + better error states                                     | File-import only                                                                                         |
| Transaction list w/ search      | Yes                   | + split, merge, hide, notes, tags, receipts                    | Yes (split/merge/hide/tags/notes; receipts deferred)                                                     |
| Auto-categorization             | Yes (weak)            | Rules + ML + LLM                                               | Rules + dictionary; pluggable interface for LLM/ML                                                       |
| Budgets — cap                   | Yes                   | Yes                                                            | **Yes**                                                                                                  |
| Budgets — zero-based / envelope | No                    | YNAB, Actual                                                   | Schema reserved; engine in v2                                                                            |
| Budgets — flexible / rollover   | No                    | Monarch flex, Simplifi                                         | Schema reserved; engine in v2                                                                            |
| Budgets — safe-to-spend         | No                    | Simplifi                                                       | Schema reserved; engine in v2                                                                            |
| Net worth tracking              | Yes                   | + asset classes, alternatives (Kubera)                         | Yes (accounts + holdings)                                                                                |
| Investment tracking             | Basic                 | Cost basis, allocation, performance                            | Basic balances + holdings; cost basis stretch                                                            |
| Loan / mortgage tracking        | Balance only          | Amortization, payoff date, escrow breakdown (Monarch, Empower) | Wells Fargo mortgage with full principal/interest/escrow split, amortization curve, escrow disbursements |
| Cash flow                       | Yes                   | + forecasting                                                  | Historical + simple forward projection                                                                   |
| Goals                           | Basic                 | Multi-goal, debt payoff (Monarch Goals 3.0)                    | Schema reserved; UI in v2                                                                                |
| Recurring detection             | Yes                   | Subscription tracker (Rocket)                                  | Yes (recurring detection only)                                                                           |
| Reports & charts                | Yes                   | Customizable, comparison                                       | Yes                                                                                                      |
| Couples / shared                | No                    | Yes (Monarch standout)                                         | No, design for later                                                                                     |
| Mobile                          | Yes                   | iOS + widgets, Apple FinanceKit                                | No                                                                                                       |
| AI / MCP                        | No                    | Spendify MCP, Monarch AI Assistant                             | MCP server stub (optional package, post-v1)                                                              |
| CSV import                      | Limited               | Standard                                                       | First-class                                                                                              |
| OFX / QFX / QBO import          | Limited               | Mixed                                                          | First-class                                                                                              |
| PDF import                      | No                    | Some                                                           | v2                                                                                                       |
| Receipt scanning                | No                    | Monarch new                                                    | Deferred                                                                                                 |
| Multi-currency                  | Limited               | Some                                                           | USD only v1; schema is currency-aware                                                                    |
| Privacy / local-first           | No                    | Actual Budget, Firefly III                                     | **Yes — core differentiator**                                                                            |
| Developer API                   | No                    | Lunch Money                                                    | Yes (local OpenAPI)                                                                                      |
| Spreadsheet-style transparency  | No                    | Tiller                                                         | CSV/JSON export + every aggregation reproducible from SQL                                                |

## 6. Functional Requirements (v1)

### 6.1 Ingestion

- **FR-1.1** Two equally-supported v1 entry points for ingestion:
  - **CLI**: `finance ingest <file>` / `finance ingest --dir <path>`. The user drops files into `data/imports/` (or any path they pass directly).
  - **UI**: drag-and-drop or file-picker upload via the **Imports** page. Streams the file(s) through the local API to Layer 1 with the same idempotency and dedup guarantees as the CLI. See FR-7.6.
  - Both paths converge on a single internal entry point: `IngestionPipeline.ingestFile(path)`. There are no UI-only or CLI-only behaviors. Anything you can do in one, you can do in the other.
- **FR-1.2** Supported formats v1: **CSV, OFX, QFX, QBO**. PDF is v2.
- **FR-1.3** Each ingestion produces an `import_batch` row with file hash, parser, parser version, source institution, account hint, counts, warnings, errors, status, and **`origin TEXT CHECK(origin IN ('cli','ui','api','watcher'))`** so the user can audit how each batch arrived (`watcher` reserved for v2).
- **FR-1.4** Idempotent dedup: stable transaction fingerprint hash (institution + account + date + amount_minor + normalized description + check_no + posting_status). Identical behavior whether the file arrived via CLI or UI.
- **FR-1.5** Quarantine queue at `data/quarantine/` for unparseable files with sidecar `<file>.error.json` containing human-readable diagnostics. UI-uploaded files that fail parsing land here identically.
- **FR-1.6** Archival: ingested files moved to `data/archive/<sha256_prefix>/<original_name>`.
- **FR-1.7** Raw row preservation: every parsed row is also stored in `raw_import_items` with original JSON/text payload for audit and reparse.
- **FR-1.8** Preview before commit: every CLI/API ingest can run with `--preview` (CLI) or `previewOnly=true` (API/UI) to surface new/duplicate/possible-duplicate/error counts before any write. The UI defaults to preview-then-commit; the user must click **Commit** after reviewing the classification table.
- **FR-1.9** CLI: `finance ingest <file>`, `finance ingest --dir <path>`. **No watcher in v1**; the ingestion entry point is a single `ingestFile(path)` function so a v2 chokidar watcher is purely additive.
- **FR-1.10** **UI upload contract**:
  - Drag-and-drop a single file or multiple files; file picker accepts the same set; folder upload via `<input webkitdirectory>` accepted (browser support permitting).
  - Browser uploads via `multipart/form-data` to `POST /ingest/upload` on the local API; the API streams the body straight into Layer 1's `storeRaw()`, fsyncs, and returns the `file_object_id`. The browser never holds the file in memory beyond the streaming buffer.
  - The uploaded bytes always land in `data/raw/` (Layer 1) via content-addressing — they do **not** pass through `data/imports/`. This avoids two-step write semantics (uploads aren't "drops"; they're direct Layer 1 captures).
  - Per-file progress (bytes uploaded, parser progress) is streamed back via Server-Sent Events on `GET /ingest/progress/:batch_id` so the UI can show a per-file progress bar even for 50 MB Chase 7-year exports.
  - Account routing ambiguity (PRD §2.12.4.5 in the plan) is resolved interactively in the UI: when the parser can't match `account.mask`, the wizard prompts the user with a picker of existing accounts + a "Create new account" option before Layer 3 commit. Layer 1 + Layer 2 are written regardless.

### 6.2 Normalization

- **FR-2.1** Canonical schema (see §8) abstracts institution quirks: sign conventions, date formats, memo vs. description, check numbers, pending/posted.
- **FR-2.2** Currency normalized to ISO 4217. v1 ships USD only; schema supports multi-currency.
- **FR-2.3** Account-perspective signs: positive = value into account, negative = value out.
- **FR-2.4** Source identifiers preserved: OFX `FITID`, check number, account mask, statement id, file row number.
- **FR-2.5** Merchant normalization: strip POS prefixes, location suffixes, store numbers; canonical merchant id.
- **FR-2.6** Holdings normalization: ticker, CUSIP, lot, quantity_decimal, cost_basis_minor (when statement provides), market_value_minor, as_of_date.
- **FR-2.7** Splits: child rows whose `amount_minor` sums exactly to the parent — exact integer equality, asserted by property test.
- **FR-2.8** Transfers: linked transaction pairs via `transfer_group_id`.

### 6.3 Deduplication, Balance Reconciliation, and Transfer Reconciliation

Three distinct correctness concerns share this section because they are often confused.

#### 6.3.1 Deduplication (within an account)

Deduplication is deterministic and explainable. Match priority (first match wins):

1. **Exact source id:** institution + source account id + source transaction id (FITID). Chase QFX delivers ~99% Tier-1 matches because Chase emits stable FITIDs across exports.
2. **Repeated file row:** file hash + row fingerprint (`(file_object_id, raw_import_item.row_index)`). Catches re-staging of the same file.
3. **Stable normalized fingerprint:** `account + posted_date + amount_minor + normalized_description + check_no + posting_status`. Enforced by `UNIQUE INDEX on transaction.fingerprint`. This is the catch-all for CSVs (which lack FITIDs) and for the realistic overlapping-range case (April 1–30 import last month, then April 15 – May 15 this month — same fingerprint per overlapping row, dedup'd at the DB constraint, no insert).
4. **Fuzzy candidate:** same account, same `amount_minor`, ±1–3 day window, edit-distance description, same MCC if available — flagged as `possible_duplicate` and surfaced in the Duplicate Review UI. **Never auto-merged.**

Each row is classified as one of:

- `new` — no prior match; insert.
- `exact_duplicate` — Tier 1/2/3 match against an existing posted row with identical fields; no write.
- `update_pending_to_posted` — Tier 1 or Tier 3 match against an existing row whose `status='pending'`, where the incoming row's `status='posted'`. The existing row is **updated in place** (same `id`, same `fingerprint` if the fingerprint was computed from posted fields, otherwise the fingerprint is recomputed and the UNIQUE INDEX is enforced post-update). Mutable on update: `status`, `posted_at`, `raw_description` (if the bank cleaned it up between pending and posted), `merchant_id` if re-resolved, `import_batch_id` to point to the latest batch. **Never mutable on update:** `account_id`, `amount_minor`, `direction`, user-set `category_id`, `notes`, `tags`, `is_hidden`, splits, transfer links — user state is sticky. The change is recorded via `audit_event` with `action='transaction.posted'`.
- `possible_duplicate` — Tier 4 candidate; written with `status='pending_review'` flag or surfaced via the Duplicate Review queue; never silently merged.
- `parse_error` — row could not be normalized; surfaced via the import batch's `errors_json`.

Every dedup decision carries an `explanation` string written to the import batch report. The CLI's classification table (`new | exact_dup | possible_dup | update | error`) and the Imports page show counts per tier. Users can drill into any flagged row to see which tier matched and on what fields.

#### 6.3.1.1 Re-ingestion contract

Re-importing a statement — same file dropped twice, overlapping date ranges across two files, the same data downloaded in a different format, or a re-parse triggered by a parser bug fix — **never duplicates transactions**. The guarantee is provided by four layers of defense, each strictly stronger than the one below:

1. **Layer 1 content addressing.** Same bytes → same SHA-256 → same `file_object` row. Dropping the same file twice (any name) writes zero new bytes to `data/raw/` and creates zero new `file_object` rows.
2. **Layer 2 staging idempotency.** `stage()` is keyed by `(file_object_id, parser_version)`. Re-running with the same parser version is a no-op. A parser bump writes a _new_ staged file alongside the old; old transactions remain linked to the old staged file.
3. **Layer 3 four-tier dedup.** Even when bytes differ (a fresh download from the bank with a slightly different range), per-row dedup catches the overlap. Tier 1 (FITID) is the cleanest; Tier 3 (fingerprint UNIQUE) is the universal backstop; Tier 4 (fuzzy) never auto-merges.
4. **Database UNIQUE constraint.** `transaction.fingerprint` is the last line of defense. Even if a bug bypassed Tiers 1–4, the DB `UNIQUE` constraint would reject the insert. CI integration tests assert the constraint exists and is enforced.

**The `--preview` flow.** `finance ingest <file> --preview` runs Layer 1 + Layer 2 + a dry-run normalize and prints the classification table without committing to Layer 3. This is the recommended first step for any non-trivial re-ingest. The user sees exactly how many rows would be `new`, `exact_duplicate`, `possible_duplicate`, `update_pending_to_posted`, or `parse_error` before any DB write.

**Force re-ingest is rare.** There is no `--force` flag on `finance ingest`. The only ways to make the same logical transaction appear twice are (a) intentionally seeding a different `account.mask` (different account row, same description and amount) or (b) the `possible_duplicate` queue not yet being resolved. Both are deliberate user actions, not silent bugs.

**Re-parse and re-normalize.** `finance reparse --file-object <id>` and `finance renormalize` both go through the same four-tier dedup engine on the normalize step. Re-parsing after a parser bug fix mutates existing transactions in place (Tier 1/3 match → update); it does not duplicate.

**Idempotency invariants (asserted by property tests, Plan §2.10):**

- Re-importing the same file (same bytes, any name) yields zero new `file_object` rows and zero new `transaction` rows.
- For two synthesized statement files sharing N overlapping rows, the DB ends with `total_a + total_b − N` transactions.
- Random subset re-ingestion (`reparse` with arbitrary `file_object_id` ordering) produces the same final `transaction` set as a single full ingest.
- Pending→posted promotion preserves the original `transaction.id`: `tx.id` before and after the posting update are equal.

#### 6.3.2 Balance reconciliation (statement vs. local)

`finance reconcile --account <slug>` compares the latest stored balance vs. statement balance and surfaces gaps. This catches missed imports, parsing errors, and pending-vs-posted edge cases. Read-only — never modifies transactions.

#### 6.3.3 Transfer reconciliation (across accounts)

**The problem.** When a user pays a Chase credit card from PNC checking, both institutions emit a transaction:

- PNC checking: `-$500.00` ("PAYMENT - CHASE CARD 1234")
- Chase credit card: `+$500.00` ("PAYMENT - THANK YOU")

Without reconciliation, **cashflow reports double-count this $500 as both an expense (the CC payment from checking) and as income (the payment received on the credit card)**, and the credit-card transactions that the payment covered get categorized as Groceries, Gas, etc. — also looking like spend. The user's "monthly expenses" number is then wildly wrong.

The same problem occurs for:

- **Mortgage payment from checking** (checking debit ↔ mortgage credit; the mortgage side then explodes into principal/interest/escrow via `loan_payment_breakdown`).
- **Brokerage funding** (checking debit ↔ brokerage cash credit).
- **Inter-bank transfer** (checking ↔ savings, possibly across institutions).
- **Credit card balance transfer** (one card debit ↔ another card credit).
- **Brokerage internal sweep** (cash ↔ money-market fund within the same brokerage account).

**The matching algorithm — four-tier, deterministic, explainable.** Mirrors the dedup engine's design.

1. **Tier 1 — Explicit reference id.** Some institutions emit a transfer reference in the description (e.g., `REF#12345678`, OFX `REFNUM`). When two transactions across two accounts share the same reference, link them.
2. **Tier 2 — Counterparty pattern + amount + date window.** Source description matches a known transfer-out pattern (`"AUTOPAY"`, `"CHASE EPAY"`, `"ONLINE PAYMENT TO"`, `"WEB PMT"`, `"PRINCIPAL+INT"`, `"WIRE OUT"`); destination description matches a transfer-in pattern (`"PAYMENT - THANK YOU"`, `"ELECTRONIC PMT RCVD"`, `"DEPOSIT"`, `"WIRE IN"`); same `amount_minor` (opposite directions); dates within ±3 days (configurable).
3. **Tier 3 — Account-mask in description.** When the source-side description contains the destination account's last-4 mask (very common: `"PAYMENT TO ...1234"`), pair by mask + amount + date window.
4. **Tier 4 — Strong heuristic candidate.** Same amount, opposite directions, ±5 days, no other transfer pattern matched → goes to **Reconciliation Review** queue. **Never auto-linked.**

Every link decision writes to `transfer_link_log` with the tier, matched fields, and a human-readable explanation. Same explainability contract as deduplication.

**When reconciliation runs.** Three triggers:

1. After every successful ingest commit (Layer 3 write), the new transactions are matched against existing unmatched transactions in other accounts.
2. On demand: `finance reconcile transfers [--since <date>] [--account <slug>]`.
3. After a categorization rule change that affects transfer-pattern detection.

**Idempotency.** Re-running reconciliation never creates duplicate links; it never breaks existing user-confirmed links; and it never auto-promotes Tier 4 candidates without explicit user action.

**User control.**

- Manual link: `finance transfers link <tx-id-a> <tx-id-b>` (or UI button on the Reconciliation Review page).
- Manual unlink: `finance transfers unlink <transfer-group-id>` — keeps the audit row, sets `transfer_link.status='user_unlinked'`.
- "This is not a transfer" override: prevents future auto-matching of the same pair pattern.

**Effect on reports.**

- **Cashflow reports** exclude transferred amounts from both income and expense.
- **Spend-by-category** ignores transfer transactions entirely (transfers aren't categorized, they have `category.kind='transfer'`).
- **Net worth** is unchanged (the offsetting debits/credits cancel).
- **Mortgage reporting** is special: the principal portion of a mortgage payment is a transfer (asset → liability reduction), but the interest + escrow portions remain expense even after reconciliation. See §6.10 for the mortgage-specific split logic.

**Schema (see §8 for full DDL).**

- `transfer_group(id, kind, status, created_at, confirmed_at, confirmed_by)` — owns the relationship.
- `transfer_link(id, transfer_group_id, transaction_id, role)` — `role ∈ {'source','destination'}`.
- `transfer_link_log(id, transfer_group_id, tier, matched_fields_json, explanation, created_at)` — audit.
- Existing `transaction.transfer_group_id` continues to work and now FKs to `transfer_group.id`.

### 6.4 Categorization

- **FR-4.1** Hierarchical categories (parent/child); ships with sensible defaults (Mint-style taxonomy).
- **FR-4.2** Rules: predicate (regex on description, amount range, account, MCC, direction, date) → action (set category, rename merchant, add tags, mark transfer, hide, exclude from budget, mark reimbursable, split template). Ordered, first-match wins.
- **FR-4.3** Curated merchant dictionary (`merchants.seed.json`) — ~500 common US merchants with display name, aliases, default category.
- **FR-4.4** User overrides take priority over rules and dictionary; overrides are sticky per merchant.
- **FR-4.5** Pluggable `Categorizer` interface: `UserOverride → Rules → MerchantDictionary → null`. Future LLM/ML categorizers slot in without core changes.
- **FR-4.6** Every automated categorization writes to `rule_application_logs` with rule id, transaction id, result, and timestamp — every assignment is explainable.
- **FR-4.7** CLI: `finance categorize`, `finance rules add/list/show/test/delete/import/export`, `finance report categorization-coverage`.

### 6.5 Storage

- **FR-5.1** SQLite is the canonical OLTP store. Single file at `data/db/finance.sqlite`. WAL mode, foreign keys on.
- **FR-5.2** Migrations via Drizzle ORM + drizzle-kit.
- **FR-5.3** Backup is a literal file copy; restore is the inverse. CLI: `finance db backup <path>` (Layer 3 SQLite only) / `finance db restore <path>`. A `finance backup --full <path>` command tars Layer 3 (`data/db/`) **and** Layer 1 (`data/raw/`), Layer 2 (`data/staged/`), and `data/quarantine/` into a single gzipped archive for full disaster-recovery; the corresponding `finance restore --full <path>` extracts and verifies layer lineage via `finance verify --layers`.
- **FR-5.4** All money columns are `INTEGER` (minor units). All non-cent decimal columns are `TEXT` (canonical decimal strings). **Never `REAL` for money or quantities.**
- **FR-5.5** FTS5 over transaction descriptions, normalized merchants, notes, and tags.
- **FR-5.6** Analytics queries v1: SQLite views and CTEs. DuckDB sidecar evaluated in Phase 7 (see implementation plan).

### 6.6 API

- **FR-6.1** Local Hono HTTP API on `127.0.0.1`, default port 4317. Configurable.
- **FR-6.2** OpenAPI spec generated from Zod route schemas; available at `/openapi.json`.
- **FR-6.3** Routes (v1):
  - `GET/POST/PATCH/DELETE /accounts`
  - `GET /transactions` (filters: date, account, category, merchant, tag, q, amount range)
  - `GET /transactions/:id`, `PATCH /transactions/:id` (category, notes, hidden)
  - `POST /transactions/:id/split`, `POST /transactions/merge`
  - `GET/POST/PATCH/DELETE /categories`
  - `GET/POST/PATCH/DELETE /rules`
  - `GET /imports`, `POST /ingest` (with `?preview=true`)
  - `GET/POST/PATCH/DELETE /budgets`, `GET /budgets/:id/evaluation`
  - `GET /reports/cashflow`, `/spend-by-category`, `/net-worth`, `/top-merchants`, `/recurring`, `/categorization-coverage`
  - `GET /review/inbox` — counts per queue plus the first page of each (parse-errors, duplicates, transfer-candidates, uncategorized, user-flagged)
  - `GET /review/parse-errors`, `POST /review/parse-errors/:id/resolve`, `POST /review/parse-errors/:id/retry`
  - `GET /review/duplicates`, `POST /review/duplicates/:id/merge`, `POST /review/duplicates/:id/keep-both`, `POST /review/duplicates/:id/not-duplicate`
  - `GET /review/uncategorized` (filters: account, since, owner)
  - `GET /review/flags`, `POST /transactions/:id/flag`, `POST /flags/:id/resolve`
  - `GET /healthz`, `GET /openapi.json`
- **FR-6.4** Money fields on the wire: `{ amount_minor: string, currency: string }` — string-encoded `bigint` + ISO 4217 code. Zod schemas enforce the regex and transform on both sides.
- **FR-6.5** Security defaults: bind 127.0.0.1 by default; optional `LOCAL_FIRST_FINANCE_BEARER_TOKEN` env for non-localhost binds; CORS allowlist configurable.
- **FR-6.6** CLI ↔ API: CLI commands can either call the API (when `serve` is running) or invoke the packages directly (headless).

### 6.7 Client UI

- **FR-7.1** React 19 + Vite + TypeScript strict + Tailwind + shadcn/ui + Recharts.
- **FR-7.2** TanStack Router (file-based routes), TanStack Query, TanStack Table, TanStack Virtual, TanStack Form.
- **FR-7.3** OpenAPI-generated TS client consumed via TanStack Query hooks.
- **FR-7.4** Pages v1: Dashboard, Accounts, Transactions, Imports, **Review**, Categories & Rules, Budgets, Reports, Settings.
- **FR-7.5** Transaction grid is virtualized; renders 100k rows without jank; fully keyboard-navigable.
- **FR-7.6** Import wizard: drag/drop or browse, detect institution/format, preview parsed/duplicate/error counts, commit. See FR-1.10 for the upload contract.
- **FR-7.7** Duplicate review UI for fuzzy candidates flagged in §6.3.1. Surfaced inside the Review Inbox (FR-7.11) and also linkable directly.
- **FR-7.8** Rule editor with live preview against historical transactions.
- **FR-7.9** Empty states and onboarding: prompts to set up the data folder and ingest the first statement.
- **FR-7.10** Offline-capable; talks only to the local API at `http://127.0.0.1:<port>`.
- **FR-7.11 Review Inbox.** A single page that aggregates every "needs your attention" item across the system so the user never has to hunt through error logs. Five queues, each with its own count badge in the left-nav and on the Dashboard:
  1. **Parse errors / quarantined files** — files whose Layer 1 → Layer 2 stage failed. Surfaces the `data/quarantine/<sha>.error.json` payload as a readable diagnostic with: parser, parser version, the offending row(s), and the error message. Actions: **Retry** (re-runs `stage()` after a parser update), **Mark resolved** (sets a sticky dismissal flag — the file stays in `data/raw/` but no longer surfaces in the inbox), **Open in finder** (shows the host path), **Copy diagnostic** (clipboard copy for bug reports).
  2. **Possible duplicates** — Tier-4 fuzzy-dedup candidates from §6.3.1. Side-by-side view of the candidate pair with Merge / Keep both / "Not a duplicate" actions.
  3. **Transfer-reconciliation candidates** — Tier-4 transfer pairs from §6.3.3. Confirm / Reject / "Not a transfer" actions.
  4. **Uncategorized transactions** — transactions whose `category_id IS NULL` after the full categorizer chain ran (`UserOverride → Rules → MerchantDictionary`). Bulk-editable; "Create rule from this transaction" wizard one click away.
  5. **User-flagged items** — transactions the user explicitly flagged for follow-up (see FR-7.13). Includes a per-flag note and an "owner_label" (re-using §6.12's free-text tag so the user can scope follow-ups by household member).
- **FR-7.12 Imports detail page.** The Imports batch list (already in FR-7.4) drills into a per-batch detail page showing: file metadata (sha256, parser, parser version, origin), the full classification table (`new | exact_dup | possible_dup | update | error`) with row-level drill-in, raw `errors_json` rendered as a readable list, **Retry** (re-stages from Layer 1), **Re-normalize** (re-runs Layer 2 → Layer 3 with the current normalizer_version), **Re-parse** (re-runs Layer 1 → Layer 2 with the current parser_version), and a link to the corresponding `data/raw/` file metadata.
- **FR-7.13 Flag affordance.** Every transaction row in any view (Transactions grid, Imports detail, Review Inbox) has a flag icon. Clicking it opens a small popover with a free-text note field and a "follow-up category" (`needs_category`, `needs_rule`, `looks_wrong`, `bank_issue`, `other`). The flag persists via the `user_flag` table (§8); flagged rows appear in the **User-flagged items** queue and the row carries a visible flag indicator until resolved. Resolving writes to `audit_event` with `action='user_flag.resolved'`. Flags are append-only history (multiple flags per transaction over time are kept).
- **FR-7.14 Dashboard "Needs review" widget.** A compact card on the Dashboard surfaces the total count across all five Review Inbox queues with a single-click link to the inbox. Goes to zero (with a green check) when everything is resolved — the "inbox-zero" experience is a deliberate design target.
- **FR-7.15 Categorization coverage report (UI).** The CLI report `finance report categorization-coverage` has a UI equivalent at **Reports → Categorization Coverage**: percent categorized per account, total, last 30 days, last 12 months, with drill-in to the uncategorized rows for each slice (reuses the Review Inbox's Uncategorized queue with pre-applied filters).
- **FR-7.16 Per-batch failure email-style summary.** When the UI Import wizard or CLI ingest completes with errors or warnings, the result panel shows a Mint-style summary: green-yellow-red counts, top three error types, and a "View in Review Inbox" CTA. Closeable, but the underlying items persist in the inbox until resolved.

### 6.8 Budgeting

The budgeting model is designed to support four modes; v1 ships only the first.

| Mode                                              | What it is                                                                                              | v1 ships? |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------- |
| **Cap (Mint/Monarch)**                            | Per-category monthly target; progress bar; over/under indicator. Income/savings not modeled.            | **Yes**   |
| **Zero-based / envelope (YNAB/Actual)**           | Every dollar of income assigned to a category before spending; "to be assigned" = 0; envelope balances. | v2        |
| **Flexible / rollover (Monarch flex / Simplifi)** | Cap-style, but unspent rolls over (positive) and overspend carries (negative); per-category toggle.     | v2        |
| **Safe-to-spend (Simplifi)**                      | Forward-looking single number = income − bills − savings − planned; depends on recurring detection.     | v2        |

Schema is designed for all four. v1 implements `CapEvaluator` against a `BudgetEvaluator` interface; `ZeroBasedEvaluator`, `FlexEvaluator`, and `SafeToSpendEvaluator` ship as stubbed interfaces.

- **FR-8.1** Per-category targets; aggregated dashboard with progress, projected end-of-period, variance.
- **FR-8.2** Income vs. expense vs. transfer separation; transfers excluded from spend.
- **FR-8.3** Period: monthly v1; weekly/yearly schema-ready.
- **FR-8.4** Snapshot tests cover engine outputs across edge cases (mid-month, transfers, refunds, splits).

#### 6.8.1 Historical Target Preservation

The single biggest correctness concern for budgeting is **target drift**: when the user changes a category target today, prior months' reported variance must not silently change. Mint and YNAB famously get this wrong (YNAB by design — "no, editing a target will change it in all instances of that target, in prior and future months"). Copilot Budgets 2.0, Skwad, and Actual Budget all fixed it the same way: two-level storage with per-period overrides and a user-visible edit scope.

This project adopts that pattern.

**Two-level storage.**

- `budget_line.target_minor` — the **category-level default**: the user's current standing intent for "what should Groceries cost in a typical month."
- `budget_line_period.target_minor` — **per-period materialization**: a frozen snapshot of what the target was for a specific month. Evaluator always reads the per-period row when it exists; falls back to `budget_line.target_minor`; falls back to `0`.

**Materialization.** A `budget_line_period` row is created lazily on **first-of** three triggers, via a single idempotent helper `findOrCreateBudgetLinePeriod(budget_line_id, period_key)`:

1. **Ingest** — when a transaction whose category and date imply a `(budget_line, period)` slot lands in Layer 3, materialize the slot before reporting. Most common trigger.
2. **Evaluation** — when the evaluator computes a budget for a period that has no row yet (e.g., the user visits the Budget page for a future or otherwise-unseen month).
3. **Edit** — when the user explicitly sets a target for a specific period.

Each materialization writes an `audit_event` with `materialized_trigger ∈ {'ingest','evaluation','edit','restore'}`.

**Target inheritance on materialization.** When a new `budget_line_period` row is created, its `target_minor` is inherited as follows, in order:

1. The most-recent-prior-period's `budget_line_period.target_minor` for the same `budget_line`.
2. `budget_line.target_minor` (the category default).
3. `0`.

This means gradual increases propagate: raising Groceries from $500 to $600 in April means May, June, July … inherit $600 when they materialize. February and March stay at their frozen $500.

The existing `budget_line.rollover_enabled` flag continues to mean **unspent balance carryover** (Monarch flex / Simplifi behavior). It is orthogonal to target inheritance. In code and docs, the word "rollover" refers only to balance carryover; the new behavior is called "inheritance."

**Edit scopes.** Every target edit (CLI or UI) prompts with a required scope picker:

1. **This period only** — write/update one `budget_line_period` row.
2. **Future periods (recommended default)** — write per-period rows for the current period forward, stopping at the next existing user-override row (so explicit overrides for future months are not clobbered).
3. **All periods** — overwrite all existing `budget_line_period` rows for this `budget_line`, regardless of source.
4. **Set as new default** — additionally update `budget_line.target_minor` so future materializations inherit from this value. Combinable with any of the three above.

Dismissing the picker (Esc, click outside) **cancels** the edit. A "remember my choice for this session" checkbox is offered; the choice is session-scoped (`localStorage`), never persisted to the DB.

**Audit.** Every successful target change writes an `audit_event` row with `{ scope, before_target_minor, after_target_minor, affected_period_keys, materialized_trigger }`. Audit rows are **append-only forever** (consistent with Layer 1/Layer 2 ingestion under ADR-008). Restore-from-audit creates a **new** forward edit; it never mutates or deletes the prior audit row.

**Surfaces (Phase 6):**

- **Reports → Budget History tab**: category × month grid showing target per cell; "edited" indicator; per-cell click opens the edit history with a Restore button.
- **Per-category timeline**: target value over time as a line chart with edit markers; tooltip surfaces the audit event.
- **Budget Drift report**: side-by-side `target_at_period_close` vs `target_current` per (category, month), highlighting where they diverge.
- **CLI**: `finance budgets set --scope <this-period|future|all|set-default> [--period <yyyy-mm>]`, `finance budgets history`, `finance budgets restore --audit-event <id>`, `finance budgets drift`.

**Why this is correct.** Past months' variances depend only on `budget_line_period.target_minor` rows that are frozen at materialization. The only way to change a past month's reported target is `--scope this-period` or `--scope all` against that specific period — an explicit, prompted, audit-logged action. Default edits never rewrite history.

### 6.9 Investments

v1:

- Investment accounts, securities, holdings snapshots, investment transactions, cash balances.
- Vanguard importer for buy/sell/dividend/reinvestment/fee/transfer activity where exported.
- Manual or imported prices.
- Net-worth contribution by brokerage account.

v2+:

- Allocation by asset class, account, ticker, tax treatment.
- Time-weighted and money-weighted returns.
- Benchmark comparison.
- Dividend income trends.
- Expense-ratio / fee analyzer.
- Tax lots, realized/unrealized gains, rebalancing guidance.

### 6.10 Loans & Mortgages

v1:

- **Account model:** `kind='mortgage'` (or `'loan'`) with loan-specific fields: `original_principal_minor`, `current_principal_minor`, `interest_rate_decimal`, `rate_type` (`fixed`/`arm`/`io`), `loan_term_months`, `first_payment_date`, `maturity_date`, `escrow_enabled`.
- **Wells Fargo mortgage importer:** parses CSV/QFX from the Wells Fargo home-mortgage portal; explodes each payment into a `loan_payment_breakdown` row with `principal_minor`, `interest_minor`, `escrow_minor`, `extra_principal_minor`, `fees_minor`, `other_minor`. Sum of components must equal the parent transaction's `amount_minor` exactly (asserted by property test).
- **Escrow disbursements:** `escrow_disbursement` rows track property tax, homeowners insurance, PMI, and flood-insurance payouts when the statement provides them.
- **Net-worth contribution:** mortgage liability contributes negatively to net worth at `current_principal_minor` (sourced from statement, never recomputed locally to avoid drift from Wells Fargo's amortization engine).
- **UI views:**
  - **Mortgage detail page:** current principal, scheduled payoff date, monthly payment broken into principal/interest/escrow/extra, year-over-year amortization curve.
  - **Escrow timeline:** chronological list of escrow disbursements grouped by kind (tax/insurance/PMI).
  - **Account row on Dashboard / Accounts:** shows balance as a negative liability with a progress bar from `original_principal_minor` to `0`.
- **Reports:** total interest paid YTD; total escrow paid YTD; remaining loan term in months; what-if extra-payment calculator (post-v1).

v2+:

- Multi-loan support (auto loans, student loans, HELOC, personal loans). The schema already accommodates `kind='loan'`; v2 ships parsers for additional issuers.
- Refinance modeling: link an old loan account to a new one and preserve the historical `loan_payment_breakdown` chain.
- Amortization-schedule projection: recompute the expected remaining schedule from `current_principal_minor` + `interest_rate_decimal` + remaining term and show projected vs. actual divergence.
- ARM rate-change history via `audit_event`.
- HELOC draws and repayments.
- Goal-based payoff planning ("pay off by 2035 — show me the extra-principal needed").

### 6.11 Numeric Discipline (currency safety)

The product's correctness contract for money and decimal arithmetic.

**Currency representation**

- Currency stored as **integer minor units** in SQLite `INTEGER` columns named with the suffix `_minor` (e.g., `amount_minor`, `balance_minor`, `target_minor`).
- TypeScript type: `Cents = bigint & { readonly __brand: unique symbol }`.
- Never `REAL`, never `number`, never floating-point.

**Decimal quantities and prices**

- Stored as **canonical decimal strings** in SQLite `TEXT` columns named with the suffix `_decimal` (e.g., `quantity_decimal`, `price_decimal`).
- TypeScript type: `DecimalString = string & { readonly __brand: unique symbol }`.
- Never `REAL`.

**Decimal library**

- v1: **none.** In-house property-tested helpers in `packages/utils/money` cover every operation the v1 surface needs.
- v2+: `decimal.js` (or `big.js`) reserved for TWR/IRR/FX/tax-lot work, introduced behind the same helper boundary so calling code does not change.

**Wire format**

- Money on the wire: `{ amount_minor: string, currency: string }` — string-encoded `bigint` + ISO 4217.
- Zod schema: `z.string().regex(/^-?\d+$/).transform(BigInt)` inbound; `.transform(String)` outbound.
- Survives JSON round-trips at any scale, matches modern fintech (Wise, Mercury, Brex) wire conventions.

**Math helpers (`packages/utils/money`)**

- `parseDecimalToCents(s: string): Cents` — `"$1,234.56"` → `123456n`.
- `multiplyDecimalToCents(qty: DecimalString, price: DecimalString): Cents` — exact bigint multiply with banker's rounding to cents.
- `centsToDisplay(c: Cents, currency: string, opts?): string` — `Intl.NumberFormat`.
- `roundCents(value: bigint, scale: number, mode: 'half-even'): Cents`.

**Math invariants (asserted via `fast-check`)**

- `parseDecimalToCents(centsToDisplay(c)) === c` for all `c` within plausible personal-finance range.
- `sum(splits.map(s => s.amount_minor)) === parent.amount_minor` exactly.
- `multiplyDecimalToCents("1.0", price) === parseDecimalToCents(price)`.
- `multiplyDecimalToCents(qty, "0") === 0n`.
- Commutativity: `multiply(a, b) === multiply(b, a)`.
- Banker's rounding matches an enumerated reference set.

**Client-side rules**

- Wire bigint string → `Cents` via Zod transform inside the OpenAPI client.
- All client-side math is `bigint` arithmetic. No client-side decimal library.
- Display only: `formatCents(c, currency)` wraps `Intl.NumberFormat`.
- Recharts and other rendering libraries receive `Number(c) / 100` **only at the rendering boundary**, never earlier.
- Forms bind to `string` inputs, parse via `parseDecimalToCents` on submit; never bind a money input directly to a `number` field.
- Optimistic updates use `bigint` against the cached server state.

**Lint enforcement**

- Custom ESLint rule forbids `number` on any field whose name matches `/(amount|balance|price|cost|fee|value|gain|loss|target|spent|remaining)/i`.

**Why this is enough**

Every v1 aggregation (cashflow, spend-by-category, net worth, top merchants, budget evaluation, recurring detection) is integer addition over `Cents` performed by SQLite. The only non-cent decimal math is `qty × price` for holdings, computed at parse time via `multiplyDecimalToCents` and stored as `market_value_minor`. The client receives pre-aggregated integers, formats them, and renders them. No floating-point money exists anywhere in the system.

### 6.12 Account Identity & Labeling (single-user v1; household-aware schema)

A single human user often has many accounts of the same kind at the same institution: personal + joint PNC checking, three Chase credit cards (Sapphire, Freedom, Amazon), a Wells Fargo mortgage held jointly with a spouse alongside a personally-held auto loan, and so on. They also typically think of those accounts in **household-relative terms** ("my card," "our mortgage," "her checking") even when they're the only human logging into the app.

v1 ships **single-user** (single local login; no household membership table; no per-account ACL — see §3.2 non-goals). But the schema and UI give that user three free-form fields to organize their account list the way they think about it:

- **`account.nickname`** — user-given display name. Always preferred over the bank-supplied `account.name` when present. Matches Plaid's distinction between `name` (user-given) and `official_name` (bank-given). Examples: `"Joint Checking"`, `"My Amazon Card"`, `"Our Mortgage"`, `"Emergency Fund"`.
- **`account.owner_label`** — free-text tag for the user's mental grouping. **Not** a foreign key, **not** an enum, **not** an access-control field. Examples: `"me"`, `"spouse"`, `"joint"`, `"shared"`, `"kids"`, `"business"`. The UI offers a chip-style filter on this column (Monarch Shared Views in spirit, single-user-flavored). Distinct values appear as auto-complete suggestions; user is free to invent their own labels.
- **`account.display_order`** — integer for explicit sort within an institution group. Mirrors `category.sort_order`.

#### Why this is correct for v1

- **Cheap**: three nullable columns, no behavioral changes, no auth model, no new tables.
- **Industry-aligned**: Plaid (`name` vs `official_name`), Monarch (Shared Views' owner enum), Maybe Finance (`account.name`), and Bill.com (`nickname` field) all separate user-given naming from bank-given naming. Monarch's Shared Views `owner ∈ {mine, theirs, shared}` is the closest match to `owner_label`, except we keep it as free text so users with non-couple households (roommates, parents, kids, business) aren't forced into a hardcoded triad.
- **Forward-compatible**: when v2 introduces a real `household_member` table and per-member logins, `owner_label` becomes the migration source: each distinct string maps to a `household_member.id`. No data lost, no user re-tagging required.
- **Filter, don't gate**: `owner_label` only filters views — it never restricts access. v1 has one human user; v2 will introduce real ACL alongside the FK migration. This avoids accidentally shipping half-an-ACL in v1.

#### Joint transactions

A transaction inherits its account's `owner_label` for filter purposes via a SQL view (`v_transaction_with_owner`). The PRD does not add a per-transaction owner column in v1 — Monarch's per-transaction override is deferred to v2 where it makes sense alongside actual household members. A user who wants finer-grained tagging in v1 uses the existing `transaction_tag` table.

#### CLI

`finance accounts list`, `finance accounts rename <slug> --to "Joint Checking"`, `finance accounts label <slug> --owner joint`, `finance accounts reorder <slug> --position 3`. All mutations write to `audit_event` for consistency with the category mutation log (§6.13).

#### v1 non-goals (re-emphasized)

- No login system. No per-account ACL.
- No "Invite your partner" flow.
- No per-transaction owner override (use tags).
- No automatic owner inference from joint-account ownership data (bank exports don't reliably carry it).

### 6.13 Category Mutations

Categories are user-facing primitives that change over time — users rename them, recolor them, archive them, merge two into one, or split one into many. No major personal-finance app (Mint, Monarch, YNAB, Copilot, Actual, Lunch Money) preserves a "category as of date" view; renames and merges are universally retroactive across all historical transactions. Users overwhelmingly expect this behavior ("I renamed Groceries to Food; old data should follow").

This project matches the industry baseline for category mutations: **retroactive, with a full append-only audit trail.**

**Supported mutations:**

| Mutation              | Behavior                                                                                                                      | Audit `action` value  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Create                | New row in `category`                                                                                                         | `category.created`    |
| Rename                | `UPDATE category SET name = …`                                                                                                | `category.renamed`    |
| Recolor / re-icon     | `UPDATE category SET color = …, icon = …`                                                                                     | `category.recolored`  |
| Reparent              | `UPDATE category SET parent_id = …`                                                                                           | `category.reparented` |
| Archive (soft-delete) | `UPDATE category SET is_archived = 1, archived_at = …`                                                                        | `category.archived`   |
| Unarchive             | `UPDATE category SET is_archived = 0, archived_at = NULL`                                                                     | `category.unarchived` |
| Merge                 | `UPDATE transaction SET category_id = newId WHERE category_id = oldId` then archive `oldId`                                   | `category.merged`     |
| Split                 | Interactive reassignment: the user maps each historical transaction in the source category to one of N destination categories | `category.split`      |

**Hard delete is not supported in v1.** A category may be archived (hidden from pickers, excluded from new budgets) but its row and any transactions referring to it stay. A user who wants to "delete" a category must merge it into another first; this guarantees no orphan `transaction.category_id` FKs.

**Audit contract.** Every mutation writes an `audit_event` row with `before_json` and `after_json`. For `category.merged`, `before_json` records the source category's metadata + count of reassigned transactions (not the full transaction list — those remain reconstructable from `audit_event.created_at` plus the `transaction.updated_at` history). For `category.split`, the audit row records the source category, the destination categories, and the count of transactions sent to each.

**No bitemporal queries in v1.** Reports always display the category's _current_ name, color, and parent. Users wanting to know "what was this category called in April" consult the `Categories → History` view, which renders the audit log. A future bitemporal `category_version` table is **not** in scope for v1; if added later, all existing audit rows are sufficient to reconstruct prior states.

**Splits are CLI-driven in v1.** The interactive split flow (`finance categories split`) presents each transaction in the source category and lets the user pick a destination; UI support ships in v2. Merges, archives, renames, and recolors are fully UI-supported in v1.

## 7. Non-Functional Requirements

- **NFR-1 Privacy:** No network egress by default. Any third-party call gated behind explicit opt-in flags. No telemetry.
- **NFR-2 Performance:** Ingest 10k transactions <5s on M-series Mac. Transaction grid renders 100k rows virtualized. API filters 50k transactions in <200ms. Local API starts in <2s on a normal personal dataset.
- **NFR-3 Portability:** Single SQLite file under `data/db/finance.sqlite`; user backs up by copying.
- **NFR-4 Observability:** Structured `pino` logs to `data/logs/`; `finance doctor` self-diagnostic command.
- **NFR-5 Testability:** Each parser ships with a `fixtures/sanitized/` directory of redacted statement samples + golden JSON outputs. Property tests for money math.
- **NFR-6 Distribution:** `pnpm install && pnpm dev` works on a clean checkout; CI publishes prebuilt CLI binaries via `pkg`/`bun build --compile` for macOS arm64+x64 and Linux x64 in Phase 9.
- **NFR-7 Open source hygiene:** No PII in repo. Defensive `.gitignore`. Pre-commit hook scans staged files. gitleaks in CI. Sanitized fixtures only.
- **NFR-8 Numeric correctness:** All money is integer minor units; all decimal math goes through `packages/utils/money`; ESLint rule blocks regressions; property tests cover invariants.

## 8. Canonical Data Model

Conventions:

- All money columns end in `_minor` and are `INTEGER` (storing `bigint` cents).
- All non-cent decimal columns end in `_decimal` and are `TEXT` (canonical decimal string).
- All currency columns are `TEXT` with ISO 4217 code.
- All ids are ULIDs (`text` columns), branded in TypeScript.

```sql
-- Institutions, accounts, balances
institution(id TEXT PK, name TEXT, slug TEXT UNIQUE, country TEXT,
            website TEXT, parser_metadata_json TEXT)

account(id TEXT PK, institution_id TEXT FK,
        kind TEXT CHECK(kind IN ('checking','savings','credit','brokerage','loan','mortgage','cash')),
        subtype TEXT,
        name TEXT,                            -- bank-supplied name; never overwritten by user actions
        nickname TEXT,                        -- user-given display name (PRD §6.12); preferred everywhere over `name` when non-null
        owner_label TEXT,                     -- free-text household-style tag: 'me', 'spouse', 'joint', 'shared', 'kids', 'business', ... (PRD §6.12)
        display_order INTEGER NOT NULL DEFAULT 0,  -- user-controlled sort within an institution group
        mask TEXT, currency TEXT,
        opened_at TEXT, closed_at TEXT, is_active INTEGER,
        -- Loan/mortgage-specific fields (NULL for non-loan accounts)
        original_principal_minor INTEGER,
        current_principal_minor INTEGER,
        interest_rate_decimal TEXT,           -- e.g. "0.06875" for 6.875%
        rate_type TEXT CHECK(rate_type IN ('fixed','arm','io',NULL)),
        loan_term_months INTEGER,
        first_payment_date TEXT,
        maturity_date TEXT,
        escrow_enabled INTEGER)

-- View: transactions joined to their account's owner_label for filtering.
-- Defined in packages/analytics/views/ alongside v_cashflow_monthly etc.
-- CREATE VIEW v_transaction_with_owner AS
--   SELECT t.*, a.owner_label, a.nickname AS account_display_name
--   FROM transaction t JOIN account a ON a.id = t.account_id;

account_balance(id TEXT PK, account_id TEXT FK, as_of_date TEXT,
                balance_minor INTEGER, available_minor INTEGER,
                source TEXT, import_batch_id TEXT FK)

-- Imports
import_batch(id TEXT PK, source_type TEXT, institution_id TEXT FK,
             file_path TEXT, file_hash TEXT, parser TEXT, parser_version TEXT,
             account_hint TEXT, status TEXT,
             counts_json TEXT, errors_json TEXT,
             started_at TEXT, committed_at TEXT, created_at TEXT)

raw_import_item(id TEXT PK, import_batch_id TEXT FK, row_number INTEGER,
                raw_json TEXT, raw_text TEXT,
                parse_status TEXT, parse_warnings_json TEXT)

file_object(id TEXT PK, sha256 TEXT UNIQUE, original_name TEXT,
            size INTEGER, mime TEXT, archived_path TEXT, created_at TEXT)

-- Transactions
transaction(id TEXT PK, account_id TEXT FK,
            posted_at TEXT, occurred_at TEXT,
            amount_minor INTEGER, currency TEXT,
            direction TEXT CHECK(direction IN ('debit','credit')),
            status TEXT CHECK(status IN ('pending','posted')),
            raw_description TEXT, normalized_description TEXT,
            merchant_id TEXT FK, source_transaction_id TEXT,
            check_no TEXT, category_id TEXT FK,
            transfer_group_id TEXT, notes TEXT, is_hidden INTEGER,
            fingerprint TEXT UNIQUE, dedupe_key TEXT,
            import_batch_id TEXT FK,
            -- Review-inbox plumbing (PRD §6.7 FR-7.11):
            -- 'ok' is the default for the vast majority of rows; the other states surface in the Review Inbox.
            -- A row may be 'ok' AND carry one or more user_flag rows simultaneously.
            review_status TEXT NOT NULL DEFAULT 'ok'
              CHECK(review_status IN ('ok','possible_duplicate','needs_category','needs_account','transfer_candidate')),
            created_at TEXT, updated_at TEXT)

transaction_split(id TEXT PK, transaction_id TEXT FK,
                  amount_minor INTEGER, category_id TEXT FK,
                  notes TEXT, tags_json TEXT)

-- Mortgage / loan payment breakdown: principal vs interest vs escrow.
-- One row per mortgage payment transaction; sum of (principal+interest+escrow+extra_principal+fees+other) === transaction.amount_minor.
loan_payment_breakdown(id TEXT PK, transaction_id TEXT FK UNIQUE,
                       account_id TEXT FK,
                       payment_date TEXT,
                       principal_minor INTEGER NOT NULL DEFAULT 0,
                       interest_minor INTEGER NOT NULL DEFAULT 0,
                       escrow_minor INTEGER NOT NULL DEFAULT 0,
                       extra_principal_minor INTEGER NOT NULL DEFAULT 0,
                       fees_minor INTEGER NOT NULL DEFAULT 0,
                       other_minor INTEGER NOT NULL DEFAULT 0,
                       remaining_principal_after_minor INTEGER,
                       source TEXT)

-- Escrow account (for taxes + insurance) tracked separately when statement provides it.
escrow_disbursement(id TEXT PK, account_id TEXT FK,
                    disbursed_on TEXT,
                    kind TEXT CHECK(kind IN ('property_tax','homeowners_insurance','pmi','flood_insurance','other')),
                    payee TEXT,
                    amount_minor INTEGER,
                    source TEXT, import_batch_id TEXT FK)

-- Transfer reconciliation: pair an outflow at one account with an inflow at another.
transfer_group(id TEXT PK,
               kind TEXT CHECK(kind IN ('credit_card_payment','mortgage_payment','loan_payment',
                                        'brokerage_funding','brokerage_sweep',
                                        'inter_bank','balance_transfer','other')),
               status TEXT CHECK(status IN ('auto_linked','user_confirmed','user_unlinked','candidate')),
               match_tier INTEGER CHECK(match_tier IN (1,2,3,4)),
               amount_minor INTEGER NOT NULL,
               created_at TEXT NOT NULL,
               confirmed_at TEXT,
               confirmed_by TEXT)

transfer_link(id TEXT PK,
              transfer_group_id TEXT FK NOT NULL,
              transaction_id TEXT FK NOT NULL,
              role TEXT CHECK(role IN ('source','destination')) NOT NULL,
              UNIQUE(transfer_group_id, role),
              UNIQUE(transaction_id))   -- a transaction can be in at most one transfer_group

transfer_link_log(id TEXT PK,
                  transfer_group_id TEXT FK NOT NULL,
                  tier INTEGER NOT NULL,
                  matched_fields_json TEXT NOT NULL,  -- {amount, dates, descriptions, masks, ref_ids}
                  explanation TEXT NOT NULL,
                  created_at TEXT NOT NULL)

-- "Not a transfer" override: prevents auto-matching of a specific candidate pattern.
transfer_exclusion(id TEXT PK,
                   source_transaction_id TEXT FK,
                   destination_transaction_id TEXT FK,
                   reason TEXT,
                   created_at TEXT NOT NULL)

tag(id TEXT PK, name TEXT UNIQUE)
transaction_tag(transaction_id TEXT FK, tag_id TEXT FK,
                PRIMARY KEY (transaction_id, tag_id))

merchant(id TEXT PK, slug TEXT, canonical_name TEXT,
         display_name TEXT, default_category_id TEXT FK,
         aliases_json TEXT, website TEXT, notes TEXT)

-- Categorization
category(id TEXT PK, parent_id TEXT FK, name TEXT, slug TEXT,
         kind TEXT CHECK(kind IN ('expense','income','transfer')),
         color TEXT, icon TEXT, is_system INTEGER,
         exclude_from_budget INTEGER, exclude_from_totals INTEGER,
         sort_order INTEGER,
         -- Soft-delete: hidden from pickers, excluded from new budgets, but row + FKs preserved.
         -- Hard delete is not supported in v1; merge into another category first.
         is_archived INTEGER NOT NULL DEFAULT 0,
         archived_at TEXT)

rule(id TEXT PK, name TEXT, priority INTEGER, enabled INTEGER,
     conditions_json TEXT, actions_json TEXT,
     created_at TEXT, updated_at TEXT)

rule_application_log(id TEXT PK, rule_id TEXT FK, transaction_id TEXT FK,
                     result_json TEXT, applied_at TEXT)

-- Recurring & subscriptions
recurring_series(id TEXT PK, merchant_id TEXT FK, category_id TEXT FK,
                 cadence TEXT, expected_amount_minor INTEGER,
                 next_due_on TEXT, account_id TEXT FK, confidence REAL)

-- Budgets (schema reserved for all four modes)
budget(id TEXT PK, name TEXT,
       mode TEXT CHECK(mode IN ('cap','zero','flex','safe_to_spend')),
       currency TEXT, period TEXT CHECK(period IN ('monthly','weekly','yearly')),
       starts_on TEXT, ends_on TEXT)

budget_period(id TEXT PK, budget_id TEXT FK, period_key TEXT,
              income_minor INTEGER, assigned_minor INTEGER)

budget_line(id TEXT PK, budget_id TEXT FK, category_id TEXT FK,
            target_minor INTEGER,           -- category-level DEFAULT target
            rollover_enabled INTEGER,       -- balance carryover (Monarch flex / Simplifi), NOT target inheritance
            rollover_minor INTEGER)

-- Per-period materialization of a budget line. See §6.8.1.
-- Evaluator reads this row when it exists, otherwise falls back to budget_line.target_minor.
-- Materialized lazily on first-of {ingest, evaluation, edit} via findOrCreateBudgetLinePeriod().
-- New rows inherit target_minor from the most-recent-prior-period for the same budget_line,
-- falling back to budget_line.target_minor, then to 0.
budget_line_period(id TEXT PK,
                   budget_line_id TEXT FK NOT NULL,
                   period_key TEXT NOT NULL,        -- e.g. '2026-04' for monthly periods
                   target_minor INTEGER NOT NULL,
                   rollover_enabled INTEGER,        -- per-period override; NULL = inherit from budget_line
                   rollover_minor INTEGER NOT NULL DEFAULT 0,
                   source TEXT CHECK(source IN ('inherited','user_override','restore')) NOT NULL,
                   materialized_at TEXT NOT NULL,
                   materialized_trigger TEXT CHECK(materialized_trigger IN ('ingest','evaluation','edit','restore')) NOT NULL,
                   updated_at TEXT NOT NULL,
                   UNIQUE(budget_line_id, period_key))

budget_assignment(id TEXT PK, budget_period_id TEXT FK,
                  category_id TEXT FK, amount_minor INTEGER, assigned_at TEXT)
                  -- v1 unused; reserved for zero-based mode

-- Goals (reserved)
goal(id TEXT PK, name TEXT, type TEXT, target_minor INTEGER,
     current_minor INTEGER, target_date TEXT,
     account_id TEXT FK, category_id TEXT FK)

-- Investments
security(id TEXT PK, symbol TEXT, cusip TEXT, isin TEXT,
         name TEXT, asset_class TEXT, currency TEXT)

investment_transaction(id TEXT PK, account_id TEXT FK, security_id TEXT FK,
                       trade_on TEXT, settle_on TEXT, type TEXT,
                       quantity_decimal TEXT, price_decimal TEXT,
                       fees_minor INTEGER, amount_minor INTEGER,
                       source_transaction_id TEXT, import_batch_id TEXT FK)

holdings_snapshot(id TEXT PK, account_id TEXT FK, security_id TEXT FK,
                  as_of_date TEXT,
                  quantity_decimal TEXT,
                  market_value_minor INTEGER,
                  cost_basis_minor INTEGER,
                  source TEXT)

security_price(security_id TEXT FK, price_date TEXT,
               close_decimal TEXT, source TEXT,
               PRIMARY KEY (security_id, price_date))

-- Review inbox — user-flagged items (PRD §6.7 FR-7.13).
-- Append-only history: a transaction may carry multiple flag rows over time
-- (e.g., flagged, resolved, re-flagged after re-import). Resolution writes a
-- new row with status='resolved' rather than mutating the original.
user_flag(id TEXT PK,
          entity_type TEXT NOT NULL CHECK(entity_type IN ('transaction','import_batch','account','category')),
          entity_id TEXT NOT NULL,
          status TEXT NOT NULL CHECK(status IN ('open','resolved','wont_fix')) DEFAULT 'open',
          reason TEXT CHECK(reason IN ('needs_category','needs_rule','looks_wrong','bank_issue','duplicate_suspected','other')),
          note TEXT,
          owner_label TEXT,                       -- optional household-style scoping (PRD §6.12)
          created_at TEXT NOT NULL,
          resolved_at TEXT,
          resolved_by TEXT)

-- Quarantine queue surfaced in the Review Inbox (PRD §6.7 FR-7.11 queue 1).
-- One row per failed Layer 1 → Layer 2 staging attempt. The .error.json sidecar
-- on disk is the source of truth; this table is the DB-side index for fast UI queries.
-- 'resolved' = user clicked "Mark resolved" in the UI (no longer surfaces in inbox);
-- 'reparsed' = a later reparse succeeded (auto-dismissed).
quarantine_item(id TEXT PK,
                file_object_id TEXT FK NOT NULL,
                import_batch_id TEXT FK,
                parser TEXT,
                parser_version TEXT,
                error_kind TEXT,                  -- 'unsupported_format','row_parse_error','header_mismatch','encoding','other'
                error_message TEXT,
                error_json_path TEXT,             -- e.g. data/quarantine/<sha>.error.json
                status TEXT NOT NULL CHECK(status IN ('open','resolved','reparsed')) DEFAULT 'open',
                created_at TEXT NOT NULL,
                resolved_at TEXT)

-- Operational
attachment(id TEXT PK, entity_type TEXT, entity_id TEXT,
           file_hash TEXT, local_path TEXT, mime_type TEXT, created_at TEXT)

-- Append-only forever. Every budget-target edit, budget-line-period materialization,
-- restore, and category mutation writes a row here. Never UPDATEd or DELETEd.
-- Known `action` values (extensible):
--   'budget_line.target_changed'           -- default (category-level) target changed
--   'budget_line_period.target_changed'    -- per-period target changed (this-period / future / all scopes)
--   'budget_line_period.materialized'      -- new period row created via inheritance
--   'budget_line_period.restored'          -- restore-from-audit wrote a new value
--   'category.created'
--   'category.renamed'
--   'category.recolored'
--   'category.reparented'
--   'category.archived'
--   'category.unarchived'
--   'category.merged'                      -- before_json includes source metadata + reassigned-tx count
--   'category.split'                       -- after_json includes destination categories + per-dest counts
--   'account.created'
--   'account.renamed'                      -- nickname changed
--   'account.labeled'                      -- owner_label changed
--   'account.reordered'                    -- display_order changed
--   'account.archived'                     -- is_active flipped to 0
--   'account.unarchived'
--   'user_flag.created'                    -- user flagged a row for follow-up (PRD §6.7 FR-7.13)
--   'user_flag.resolved'                   -- flag closed; after_json.status='resolved' or 'wont_fix'
--   'quarantine_item.resolved'             -- user dismissed a parse error (kept the file in raw/, hid from inbox)
--   'quarantine_item.reparsed'             -- a later reparse succeeded; auto-dismissal
audit_event(id TEXT PK, actor TEXT, action TEXT,
            entity_type TEXT, entity_id TEXT,
            before_json TEXT, after_json TEXT,
            -- Budget-edit-specific helpers (NULL for non-budget actions):
            scope TEXT CHECK(scope IN ('this_period','future','all','set_default',NULL)),
            affected_period_keys_json TEXT,
            materialized_trigger TEXT CHECK(materialized_trigger IN ('ingest','evaluation','edit','restore',NULL)),
            created_at TEXT)
```

SQL views (v1) live in `packages/analytics`:

- `v_cashflow_monthly`
- `v_spend_by_category`
- `v_net_worth`
- `v_top_merchants`
- `v_recurring_candidates`

DuckDB sidecar evaluated in Phase 7+ if a real workload demands it.

## 9. Architecture

```
+-----------------------+    +-----------------------+
|  CLI (finance)        |    |  Web UI (React/Vite)  |
+----------+------------+    +----------+------------+
           |                            |
           |        OpenAPI/Zod         |
           +-----------+----------------+
                       v
              +-----------------+
              |  API (Hono)     |  HTTP on 127.0.0.1
              |  + Zod contract |  shared types via packages/model
              +--------+--------+
                       |
        +------+-------+--------+--------+--------+
        v      v       v        v        v        v
    Ingestion Categorize Budget Reports  Storage  Money
    (parsers, (rules)   (engine)(SQL    (SQLite + utils
     normalize)                  views)  Drizzle)
                                               |
                                               v
                                       data/db/finance.sqlite
                                       data/imports/
                                       data/archive/
                                       data/quarantine/
                                       data/logs/
                                       data/backups/
```

## 10. Repository Layout (pnpm monorepo)

```
local-first-finance/
├─ apps/
│  ├─ api/                # Hono server; spawnable from CLI: `finance serve`
│  ├─ client/             # React + Vite + TanStack
│  └─ cli/                # `finance` binary (Commander)
├─ packages/
│  ├─ model/              # Zod schemas, branded types (Cents, DecimalString, ids)
│  ├─ storage/            # Drizzle schema, migrations, repositories, backup/restore
│  ├─ ingest/             # Parser registry, format detector, normalization, dedup
│  │  └─ parsers/
│  │     ├─ pnc/          # CSV, OFX/QFX/QBO
│  │     ├─ chase/        # CSV, OFX/QFX/QBO
│  │     └─ vanguard/     # CSV, OFX/QFX (brokerage), holdings CSV
│  ├─ rules/              # Categorization rules engine + merchant dictionary
│  ├─ budgeting/          # BudgetEvaluator interface + CapEvaluator (v1)
│  ├─ analytics/          # SQL views, query helpers, recurring detection
│  ├─ api-contract/       # Zod schemas + route definitions shared by api & client
│  ├─ utils/
│  │  ├─ money/           # Cents, DecimalString, parse/multiply/format helpers
│  │  ├─ logging/         # pino setup
│  │  ├─ fs/              # fs-extra wrappers, hashing
│  │  └─ dates/           # date-fns wrappers, period anchors
│  └─ ui/                 # Shared React components (only if needed)
├─ fixtures/
│  └─ sanitized/          # Redacted statement samples + golden JSON
├─ docs/
│  ├─ getting-started.md
│  ├─ ingestion.md        # per-institution download instructions, quirks
│  ├─ schema.md           # ER diagram, field reference
│  ├─ rules-cookbook.md
│  ├─ architecture.md     # decision log + diagrams + ADRs
│  ├─ contributing.md
│  ├─ privacy.md
│  └─ security.md
├─ scripts/
│  ├─ dev.ts              # spawns api + client + (future) watcher
│  ├─ seed.ts             # loads synthesized demo dataset
│  └─ redact.ts           # fixture sanitizer
├─ data/                  # gitignored — local DB, imports, archives, logs, backups
├─ exports/               # gitignored — user exports
├─ .gitignore
├─ .env.example
├─ pnpm-workspace.yaml
├─ package.json
├─ tsconfig.base.json
├─ eslint.config.js       # includes custom money-type rule
├─ LICENSE                # populated when license decision is made
└─ README.md
```

### `.gitignore`

```gitignore
# Local financial data — NEVER commit
/data/
/imports/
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
# Allow only the curated sanitized fixtures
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

# Standard JS artifacts
node_modules/
dist/
build/
.turbo/
coverage/
.DS_Store
*.log
```

## 11. Technology Choices

| Layer                   | Choice                                               | Rationale                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language                | TypeScript (strict)                                  | Single language across CLI/API/parsers/UI; shared Zod schemas                                                                                                                                                                                                                 |
| Runtime                 | **Node 24 LTS**                                      | Stable type stripping, native test runner, V8 BigInt perf improvements                                                                                                                                                                                                        |
| Package manager         | pnpm workspaces                                      | Mature, fast, broadest ecosystem support                                                                                                                                                                                                                                      |
| Lint / format           | ESLint + Prettier                                    | Familiar to contributors; custom money-type rule lives here                                                                                                                                                                                                                   |
| API framework           | Hono + `@hono/node-server`                           | Tiny, typed, fetch-native, OpenAPI plugin                                                                                                                                                                                                                                     |
| Validation / contract   | Zod                                                  | Shared schemas between server and client                                                                                                                                                                                                                                      |
| Server-client RPC       | TanStack Query + OpenAPI codegen from Hono+Zod       | Type-safe, no duplicate schemas                                                                                                                                                                                                                                               |
| OLTP store              | SQLite via `better-sqlite3`                          | Embedded, durable, simple, FTS5                                                                                                                                                                                                                                               |
| OLAP engine             | Deferred to Phase 7+ (DuckDB sidecar option)         | v1 SQL views/CTEs cover all v1 reports                                                                                                                                                                                                                                        |
| ORM / migrations        | Drizzle ORM + drizzle-kit                            | Schema-as-code makes branded types (`Cents`, ids) enforceable end-to-end; `drizzle-kit generate/migrate` covers migration scaffolding without hand-writing a runner; thin SQL builder (no ORM magic, no n+1); `sql\`...\`` escape hatch for FTS5/triggers/views. See ADR-007. |
| UI                      | React 19 + Vite + Tailwind + shadcn/ui               | Modern, well-supported                                                                                                                                                                                                                                                        |
| State / data            | TanStack Query, Router, Table, Virtual, Form         | Per user requirement                                                                                                                                                                                                                                                          |
| Charts                  | Recharts (Visx considered v2)                        | Fast to ship; Visx for custom finance visuals later                                                                                                                                                                                                                           |
| OFX / QFX / QBO parsing | `ofx-js` or in-house SGML/XML reader                 | OFX is quirky; in-house keeps control                                                                                                                                                                                                                                         |
| CSV parsing             | `csv-parse` (Node) + Papa Parse (browser preview)    | Battle-tested                                                                                                                                                                                                                                                                 |
| File watcher (v2)       | `chokidar`                                           | Battle-tested; v2 only                                                                                                                                                                                                                                                        |
| Logging                 | `pino`                                               | Fast, structured                                                                                                                                                                                                                                                              |
| CLI                     | `commander`                                          | Simple, mature                                                                                                                                                                                                                                                                |
| Money math              | `bigint` + in-house `packages/utils/money`           | Exact, native; `decimal.js` reserved for v2+ TWR/IRR/FX                                                                                                                                                                                                                       |
| Money helpers           | `packages/utils/money` (parse/multiply/format/round) | Property-tested via `fast-check`                                                                                                                                                                                                                                              |
| Testing                 | Vitest, Testing Library, Playwright, fast-check      | Standard TS test stack + property tests for invariants                                                                                                                                                                                                                        |
| Secrets scanning        | gitleaks                                             | Pre-commit + CI                                                                                                                                                                                                                                                               |
| CI                      | GitHub Actions                                       | Lint, typecheck, test, fixtures, gitleaks on macOS + Ubuntu                                                                                                                                                                                                                   |

## 12. License Tradeoffs (decision deferred)

| License        | Pros                                                                                            | Cons                                                                | Comparable projects                                  |
| -------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------- |
| **MIT**        | Simplest; broadest adoption; minimal friction for contributors and forks                        | Allows closed-source SaaS forks; no patent grant                    | Most npm packages, Vite, TanStack                    |
| **Apache-2.0** | Permissive + explicit patent grant; safer for corporate adopters; clear contribution mechanics  | Allows closed-source SaaS forks                                     | Drizzle, Hono, Bun, Kubernetes                       |
| **AGPL-3.0**   | Forces forks and any hosted derivatives to remain open; strongest protection for an OSS project | Some companies refuse AGPL; smaller contributor pool; more friction | Actual Budget, Firefly III, Sure, MongoDB (pre-SSPL) |

**Decision deferred to Phase 9** before public release. The repo will ship without a `LICENSE` file until decided; until then it is "all rights reserved" and not yet open source.

## 13. CLI Surface (v1)

```bash
# bootstrap
pnpm dlx finance@latest init           # creates ./data, runs migrations
finance doctor                          # env + dependency self-check

# services
finance serve                           # starts API on 127.0.0.1:4317
finance serve --web                     # starts API + client
finance dev                             # api + web with HMR

# data — manual ingestion only in v1
finance ingest <file>                   # explicit single file
finance ingest --dir <path>             # batch a directory
finance ingest <file> --preview         # parse + dedupe report, no commit
finance imports list
finance imports show <id>
finance imports retry <id>
finance reconcile --account <slug>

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

# review inbox (parity with UI Review page — PRD §6.7 FR-7.11)
finance review                                          # summary table: counts per queue
finance review parse-errors [--status open|resolved]
finance review parse-errors retry <id>
finance review parse-errors resolve <id>
finance review duplicates                               # Tier-4 possible_duplicate queue
finance review duplicates merge <id-a> <id-b>
finance review duplicates not-duplicate <id-a> <id-b>
finance review uncategorized [--account <slug>] [--since <date>] [--owner <label>]
finance review flags [--status open|resolved] [--owner <label>]

# flagging from CLI for parity with UI affordance (FR-7.13)
finance tx flag <id> --reason <needs_category|needs_rule|looks_wrong|bank_issue|duplicate_suspected|other> --note "..."
finance tx flags <id>                                   # list flag history for a transaction
finance flags resolve <flag-id> [--status resolved|wont_fix]

# budgets — cap mode v1; scope-aware edits with full audit trail (§6.8.1)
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

# categories — retroactive mutations with full audit trail (§6.13)
finance categories list [--include-archived]
finance categories rename <slug> --to "New Name"
finance categories recolor <slug> --color "#aabbcc" [--icon utensils]
finance categories reparent <slug> --parent <parent-slug>
finance categories archive <slug>
finance categories unarchive <slug>
finance categories merge --from <slug> --into <slug>
finance categories split --from <slug> --into <slug,slug,...>   # interactive reassignment
finance categories history [--category <slug>]

# accounts — single-user nickname + owner labeling (§6.12)
finance accounts list [--include-archived] [--owner <label>]
finance accounts show <slug>
finance accounts rename <slug> --to "Joint Checking"           # sets account.nickname
finance accounts label <slug> --owner joint                    # free-text owner_label
finance accounts label <slug> --owner ""                       # clear
finance accounts reorder <slug> --position 3
finance accounts archive <slug>
finance accounts unarchive <slug>
finance accounts history [--account <slug>]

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

# full backup / restore — all four layers (db + raw + staged + quarantine)
finance backup --full ~/finance-full-2026-04.tgz
finance restore --full ~/finance-full-2026-04.tgz
```

## 14. Quickstart (target README flow)

The canonical first-run path is Docker Compose (see ADR-009). Bare-metal `pnpm dev` is the contributor path, documented in `docs/contributing.md`.

### Default: `docker compose up`

```bash
# Prereqs: Docker Desktop 4.x (or Docker Engine + compose v2). No Node required on the host.
git clone https://github.com/<you>/local-first-finance
cd local-first-finance
cp .env.example .env
docker compose up -d --build      # boots api + client + migrate job; binds 127.0.0.1 only
curl -fsS http://127.0.0.1:4317/healthz   # 200 OK within ~30 seconds

# Drop statements onto the host (bind-mounted into the api container at /data):
cp ~/Downloads/pnc-checking-2026-04.csv          data/imports/
cp ~/Downloads/chase-credit-2026-04.qfx          data/imports/
cp ~/Downloads/vanguard-brokerage-2026-04.ofx    data/imports/
cp ~/Downloads/wells-fargo-mortgage-2026-04.csv  data/imports/

# Ingest via the CLI sidecar container (v1 has no watcher):
docker compose run --rm cli ingest --dir /data/imports/

# Open the UI:
open http://127.0.0.1:4318
```

### Contributors: bare-metal `pnpm dev`

```bash
# Prereqs: Node 24 LTS, pnpm 9+
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm seed                # optional synthesized demo data
pnpm dev                 # api + client on http://127.0.0.1:4318

# Ingest with the locally-built binary:
finance ingest ~/Downloads/pnc-2026-04.csv
finance ingest ~/Downloads/chase-credit-2026-04.qfx
finance ingest ~/Downloads/vanguard-brokerage-2026-04.ofx
finance ingest ~/Downloads/wells-fargo-mortgage-2026-04.csv
```

## 15. Open Questions

| #   | Question                                                                                                     | Default if undecided                                  |
| --- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 1   | Project name (placeholder `local-first-finance`)                                                             | Decide before public release                          |
| 2   | License (MIT vs Apache-2.0 vs AGPL-3.0)                                                                      | Decide before public release; ship private until then |
| 3   | Demo data sourcing — synthesized vs redacted personal                                                        | Synthesized; redaction script exists for fixtures     |
| 4   | Pre-built CLI binary distribution mechanism (`pkg`, `bun build --compile`, `node --experimental-sea-config`) | Decide in Phase 9                                     |
| 5   | Whether to publish `local-first-finance` as a single npm package or per-app packages                         | Decide in Phase 9                                     |

## 16. Risks & Mitigations

| Risk                                      | Likelihood     | Impact   | Mitigation                                                                                                                            |
| ----------------------------------------- | -------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Bank statement format drift               | High over time | Medium   | Versioned parser adapters; fixture-driven golden tests; clear quarantine UX; raw_import_items preserved for reparse                   |
| OFX/QFX SGML quirks across versions       | Medium         | Medium   | Multi-fixture coverage from each institution; in-house parser keeps full control                                                      |
| PDF parsing brittleness                   | High           | Low (v2) | Defer to v2; require CSV/OFX in v1; treat PDF as best-effort when shipped                                                             |
| Misclassification erodes trust            | Medium         | High     | Conservative rules; never auto-merge fuzzy duplicates; sticky user overrides; rule_application_logs make every assignment explainable |
| Open-source PII leak                      | Low            | Critical | Strict `.gitignore`; pre-commit hook; gitleaks in CI; sanitized fixtures only; documented sanitizer script                            |
| Numeric correctness regression            | Low            | High     | bigint everywhere + ESLint rule + property tests + ADR-005 + code review checklist                                                    |
| SQLite scale limit                        | Low            | Medium   | DuckDB sidecar option in Phase 7+; design analytics layer behind a query interface                                                    |
| Scope creep into Mint full-feature parity | High           | Medium   | This PRD; v2 backlog explicitly captures deferred items                                                                               |
| Single-developer bus factor               | Medium         | High     | Strong docs, ADRs, fixture-driven tests, contribution guide, conservative dependency choices                                          |
| Plaid/aggregator pressure from users      | Medium         | Low      | Optional plugin design; never blocks the core local-first path                                                                        |

## 17. Decisions Locked

| Area                                                      | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Backend language                                          | TypeScript on Node 24 LTS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Package manager                                           | pnpm workspaces                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| API framework                                             | Hono + `@hono/node-server`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Validation                                                | Zod (shared via `packages/model` and `packages/api-contract`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| OLTP storage                                              | SQLite via better-sqlite3, WAL mode, FTS5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Migrations                                                | Drizzle ORM + drizzle-kit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| OLAP storage                                              | SQLite views/CTEs in v1; DuckDB sidecar evaluated Phase 7+                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Currency representation                                   | `bigint` minor units → SQLite `INTEGER`; never `number`; never `REAL`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Decimal representation                                    | Canonical decimal strings → SQLite `TEXT`; never `REAL`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Decimal library v1                                        | None — in-house helpers in `packages/utils/money`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Decimal library v2+                                       | `decimal.js` reserved behind same boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Money wire format                                         | `{ amount_minor: string, currency: string }` (string-encoded bigint)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Client numeric model                                      | `Cents = bigint & __brand`; `Number(c)/100` only at rendering boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Display                                                   | `Intl.NumberFormat` via `formatCents(c, currency)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Lint enforcement                                          | Custom ESLint rule forbids `number` on money-named fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Property tests                                            | `fast-check` invariants for all money helpers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Charts                                                    | Recharts (Visx considered v2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Styling                                                   | Tailwind CSS + shadcn/ui                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Client framework                                          | React 19 + Vite + TanStack (Query/Router/Table/Virtual/Form)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| CLI                                                       | Commander                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Logging                                                   | pino                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Testing                                                   | Vitest + Testing Library + Playwright + fast-check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Budgeting v1                                              | Cap mode only; schema + `BudgetEvaluator` interface designed for all four modes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Historical target preservation                            | Two-level storage (`budget_line` default + `budget_line_period` per-month override); lazy materialization on first-of {ingest, evaluation, edit}; new periods inherit target from most-recent-prior-period; edit scope picker {this-period, future (default), all, set-default}; modal dismissal cancels the edit; full audit log forever via `audit_event`; restore-from-audit writes a new forward edit                                                                                                                                                       |
| Category mutations                                        | Retroactive rename/recolor/reparent/archive/merge/split (industry baseline); soft-delete via `is_archived`; hard delete not supported (merge first); every mutation writes `audit_event`; bitemporal "category as of date" not in v1                                                                                                                                                                                                                                                                                                                            |
| Account labeling (single-user v1, household-aware schema) | `account.nickname` (user-given display name, preferred over bank-supplied `name`), `account.owner_label` (free-text tag: `me`, `spouse`, `joint`, `shared`, `kids`, `business`, …; **not** a user FK, **not** an enum, **not** an ACL), `account.display_order` (user-controlled sort). Distinct `owner_label` values become filter chips in the UI. No login/auth, no per-account ACL, no per-transaction owner column (use tags). Forward-compatible: v2 multi-user maps each distinct `owner_label` string to a `household_member.id` without data migration |
| Review Inbox (UI surfacing of "needs attention")          | Single Review page with five queues: parse-errors/quarantine, possible-duplicates, transfer-candidates, uncategorized, user-flagged. Dashboard widget shows aggregate count. Every transaction row in any view has a flag icon writing to `user_flag` (append-only). Every import batch has a detail page with Retry / Re-normalize / Re-parse buttons and a readable error inspector. CLI surface (`finance review …`, `finance tx flag …`) at full parity with the UI. Backed by `transaction.review_status`, `user_flag`, `quarantine_item`                  |
| First-run path                                            | `docker compose up` is the canonical README quickstart; `pnpm dev` documented under `docs/contributing.md` (ADR-009)                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Wells Fargo mortgage history horizon                      | 24 months CSV-only in v1; older payments require PDF parsing (deferred to P11). Users grow history via annual YTD imports                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Holdings prices                                           | Statement-provided only in v1; no manual entry, no CSV import, no external feed. Net worth uses `holdings_snapshot.market_value_minor` directly                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Full backup                                               | `finance backup --full <path>` tars `data/db/` + `data/raw/` + `data/staged/` + `data/quarantine/`; `finance db backup` remains for Layer-3-only quick backups                                                                                                                                                                                                                                                                                                                                                                                                  |
| Account routing on import                                 | Mask-based auto-route via `account.mask` matched against CSV header / filename; interactive `finance setup --institution <slug>` fallback when no mask match                                                                                                                                                                                                                                                                                                                                                                                                    |
| Transaction splits in reports                             | Splits replace the parent in spend-by-category and budget evaluation; cashflow continues to use the parent (which equals sum of splits by invariant)                                                                                                                                                                                                                                                                                                                                                                                                            |
| First non-rules categorizer                               | Strictly post-v1; local Ollama categorizer ships in P17                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| MCP server                                                | Nothing in v1; deferred to P20 (OpenAPI spec already enables external wrapping)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Ingestion v1                                              | Manual `finance ingest <file>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | --dir <path>`only; CSV/OFX/QFX/QBO; PDF v2; chokidar`--watch` v2 |
| Categorization                                            | Rules + curated merchant dictionary; pluggable `Categorizer` interface                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Raw file storage                                          | `data/imports/` archived by sha256; `data/quarantine/` for parser failures                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Currency support                                          | USD only v1; schema is currency-aware                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Auth                                                      | Single local user, no encryption v1; bind 127.0.0.1; optional bearer token                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Desktop packaging                                         | Tauri evaluation in Phase 7+; Rust-core escape hatch documented                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| CRDT / household sync                                     | Designed-for, not built; v2+                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Pre-commit hook                                           | Scans staged files for `*.ofx/*.qfx/*.qbo/*.csv` outside `fixtures/sanitized/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| CI secret scanning                                        | gitleaks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Project name                                              | Placeholder `local-first-finance`; decide Phase 9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| License                                                   | MIT vs Apache-2.0 vs AGPL-3.0; decide Phase 9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## 18. Research Sources Consulted

- Monarch Money: `https://www.monarchmoney.com`, `https://monarch.com/security`
- Copilot Money docs: `https://help.copilot.money`
- YNAB: `https://www.ynab.com`
- Quicken Simplifi cash flow docs: `https://support.simplifi.quicken.com/en/articles/3357429-using-projected-cash-flow`
- Empower Personal Dashboard tools: `https://www.empower.com/tools`
- Actual Budget: `https://actualbudget.org`, `https://actualbudget.org/docs/install`
- Firefly III: `https://www.firefly-iii.org`
- Lunch Money: `https://lunchmoney.app/features`, `https://lunchmoney.dev`
- Tiller: `https://tiller.com`
- Maybe / Sure: `https://maybe.co`
- Ghostfolio: `https://ghostfol.io`
- Beancount / Fava: `https://beancount.github.io`, `https://beancount.github.io/fava/`
- Stripe API conventions on integer currency amounts: `https://stripe.com/docs/currencies`
- YNAB milliunits: `https://api.ynab.com/#formats`
- Plaid balance/amount integration notes: `https://plaid.com/docs/`
