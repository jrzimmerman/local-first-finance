# ADR-005: No decimal library in v1; in-house `packages/utils/money`

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.11, Implementation Plan §1.2

## Context

Every v1 monetary aggregation (cashflow, spend-by-category, net worth, top
merchants, budget evaluation, recurring detection) is integer addition over
`Cents` performed by SQLite. The only non-cent decimal math in v1 is
`qty × price` for holdings — computed once at parse time via
`multiplyDecimalToCents` and stored as `market_value_minor`.

Libraries considered:

- `decimal.js` — full arbitrary-precision decimal.
- `big.js` — minimal arbitrary-precision.
- `dinero.js` — money-specific; opinionated about formatting.
- **None.** Use `bigint` natively plus a tiny in-house helper that does
  bigint mantissa multiplication with explicit scale tracking.

## Decision

Ship v1 with no decimal library. `packages/utils/money` exposes four
property-tested helpers (`parseDecimalToCents`, `multiplyDecimalToCents`,
`centsToDisplay`, `roundCents`) that cover the entire v1 surface. Branded
types (`Cents`, `DecimalString`, `Currency`) prevent accidental `number`
usage; ESLint rule `no-number-money` catches the rest.

v2+ may introduce `decimal.js` (or `big.js`) **behind the same helper
boundary** for TWR / IRR / FX / tax-lot work. Callers won't change.

## Consequences

- **Positive:** zero runtime deps for the most-trusted package in the
  workspace. Property tests + brand types + lint rule = defense in depth.
- **Negative:** if a v1 helper has a math bug, we own the fix — there's no
  upstream library to blame.
- **Mitigations:** `fast-check` invariants cover the helpers exhaustively;
  golden-fixture tests cross-check against hand-computed reference values.

## Revisit if

- A new workload requires arbitrary-precision division, modular exponential,
  or trig — adopt `decimal.js` behind the helpers.
