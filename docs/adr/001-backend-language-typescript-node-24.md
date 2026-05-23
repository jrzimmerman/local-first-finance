# ADR-001: Backend language is TypeScript on Node 24 LTS

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §17 ("Decisions Locked"), Implementation Plan Phase 0

## Context

The product spans a CLI, an HTTP API, statement parsers, a React UI, and a
local SQLite store. The single biggest schema-level concern is monetary
correctness across the whole stack (PRD §6.11). A second concern is solo
open-source maintainability (PRD §16: "Single-developer bus factor").

Candidate runtimes considered:

| Runtime                  | Decimal story                               | Parser ecosystem (OFX/QFX/CSV)                         | Shared-schema story                                                      |
| ------------------------ | ------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| **TypeScript / Node 24** | `bigint` + branded `Cents` + property tests | Best (csv-parse, ofx-js, file-type, fast-glob, ndjson) | Zod schemas shared across api + client + parsers in one workspace        |
| Go                       | `shopspring/decimal`                        | OK                                                     | Forces a second language for the React UI                                |
| Rust                     | `rust_decimal`                              | Weaker; OFX libs are immature                          | Forces a second language for the UI; longer iteration cycles             |
| Python                   | `decimal.Decimal`                           | Decent (`ofxparse`)                                    | Forces a second language; weaker type inference for the schemas          |
| Bun                      | same as Node                                | same as Node                                           | same as Node, but native modules (`better-sqlite3`) are a friction point |

## Decision

Use TypeScript everywhere. Run on **Node 24 LTS** specifically. Stay off Bun
as the primary runtime because (a) `better-sqlite3` has a much longer
production track record on Node than `bun:sqlite` and Drizzle's
better-sqlite3 driver is the one we've committed to (ADR-007); (b) Node 24
ships native TypeScript type stripping, V8 bigint perf wins, and the built-in
test runner; (c) Node's deployment story is well understood by reviewers.

Currency correctness is achieved by:

- `bigint` everywhere money lives
- Branded types `Cents`, `DecimalString`, `Currency` (`packages/utils/money`)
- ESLint rule `no-number-money` blocks `number` on money-named fields
- `fast-check` property tests cover the four helpers (`parseDecimalToCents`,
  `multiplyDecimalToCents`, `centsToDisplay`, `roundCents`)
- No floating-point money anywhere; Drizzle SQLite columns are
  `integer({ mode: "bigint" })` for `_minor` columns and `text()` for
  `_decimal` columns

## Consequences

- **Positive:** one language across CLI/API/UI/parsers/migrations; shared Zod
  schemas via `packages/model`; shared types via TypeScript; richest parser
  ecosystem for our four target file formats; smaller bus factor.
- **Negative:** monetary correctness is enforced by discipline (lint rule +
  property tests) rather than by the type system natively, unlike Go/Rust
  where `decimal.Decimal`/`rust_decimal` would be the natural primitive.
- **Mitigations:** the brand + lint + property-test triad provides
  defense-in-depth equivalent to native decimal types for our v1 surface.
  v2+ can introduce `decimal.js` behind the existing `packages/utils/money`
  helpers without callers changing (see ADR-005).

## Revisit if

- A hot path identifies measurable bigint overhead (unlikely for our scale).
- A future workload (TWR/IRR/FX/tax-lot) demands a decimal library —
  introduce it behind the same helper boundary, do not change the runtime.
