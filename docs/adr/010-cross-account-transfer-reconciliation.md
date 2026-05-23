# ADR-010: Cross-account transfer reconciliation — four-tier deterministic engine

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.3.3, Implementation Plan §2.11

## Context

Without reconciliation, paying a Chase credit card from PNC checking would
_double-count_ the $500 — once as an expense (the CC payment from checking)
and once as income (the payment received on the credit card). The
underlying CC transactions covered by that payment would also categorize as
Groceries, Gas, etc. — also looking like spend.

Same problem applies to mortgage payments, brokerage funding, inter-bank
transfers, balance transfers, and brokerage internal sweeps.

Approaches considered:

1. **No reconciliation.** Reports are wrong.
2. **Auto-link on amount + date alone.** False positives are common
   (two unrelated $50 transactions on the same day across accounts).
3. **ML-based pairing.** Overkill for v1; descriptive patterns have very
   high signal.
4. **Four-tier deterministic engine** mirroring the dedup engine.

## Decision

Four tiers, deterministic, explainable. Mirrors the dedup engine's design.

| Tier                                                                       | Match strength | Auto-link?                                       |
| -------------------------------------------------------------------------- | -------------- | ------------------------------------------------ |
| 1. Explicit reference id (OFX REFNUM, ACH trace #)                         | Highest        | Yes                                              |
| 2. Counterparty description pattern + amount + ±3-day window               | High           | Yes                                              |
| 3. Destination account mask in source description + amount + ±3-day window | High           | Yes                                              |
| 4. Same amount, opposite directions, ±5 days, no other tier match          | Heuristic      | **No** — surfaced in Reconciliation Review queue |

Every link writes to `transfer_link_log` with the tier and matched fields.
Every decision is explainable via `finance reconcile transfers --explain
<id>`.

Re-running reconciliation is **idempotent**. User-confirmed and
user-unlinked statuses are preserved across re-runs.

**Mortgage payments are special-cased.** The reconciliation links the
parent transactions; cashflow reports subtract
`loan_payment_breakdown.principal_minor + extra_principal_minor` from the
transfer total so interest + escrow remain expense.

## Consequences

- **Positive:** cashflow reports are correct; users can audit every link;
  Tier 4 keeps a human in the loop for ambiguous pairs.
- **Negative:** description patterns are institution-specific and drift
  over time — handled by versioned JSON pattern files.
- **Mitigations:** patterns ship as data, not code; user-confirmed and
  "not a transfer" overrides are sticky.

## Revisit if

- False-positive rate exceeds 1 % on a fixture set.
- A new institution emits patterns that don't fit Tier 1-3 — extend the
  pattern files or add a Tier-1.5.
