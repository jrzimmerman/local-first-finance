# ADR-003: Budgeting — cap mode in v1; other three modes in v2

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.8 + §6.8.1, Implementation Plan Phase 6

## Context

Four budgeting modes show up in the competitive set:

| Mode                      | Apps                   | What it is                                      |
| ------------------------- | ---------------------- | ----------------------------------------------- |
| **Cap**                   | Mint, Monarch          | Per-category monthly target; progress bar       |
| **Zero-based / envelope** | YNAB, Actual           | Every dollar of income assigned before spending |
| **Flexible / rollover**   | Monarch flex, Simplifi | Cap with unspent → next period                  |
| **Safe-to-spend**         | Simplifi               | Forward-looking single number                   |

Shipping all four in v1 explodes the engine surface, the UI surface, and the
testing surface. Most v1 users coming from Mint expect cap-mode.

## Decision

- v1 implements **cap mode only**.
- Schema reserves all four modes (`budget.mode TEXT CHECK(mode IN
('cap','zero','flex','safe_to_spend'))`).
- `BudgetEvaluator` interface accepts any mode; v1 wires only `CapEvaluator`.
  `ZeroBasedEvaluator`, `FlexEvaluator`, `SafeToSpendEvaluator` exist as
  stubs that throw `NotImplemented`.
- Historical target preservation (PRD §6.8.1) ships with v1 to prevent the
  industry's worst correctness regression (silently rewriting past months'
  variances). Two-level storage: `budget_line.target_minor` (default) +
  `budget_line_period.target_minor` (per-month materialization).

## Consequences

- **Positive:** v1 ships smaller, faster, with fewer bugs in flight.
  Schema is forward-compatible — adding a mode is one evaluator + UI work,
  not a migration.
- **Negative:** YNAB-style power users will have to wait for v2.
- **Mitigations:** the schema reservations + interface seam mean v2 mode
  rollouts are purely additive.

## Revisit if

- An early adopter is willing to take an alpha cut at zero-based mode and
  drive the design — slot into v2 immediately rather than after Phase 9.
