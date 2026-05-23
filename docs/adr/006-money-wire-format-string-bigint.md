# ADR-006: Money wire format is `{ amount_minor: string, currency: string }`

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §6.11 ("Wire format"), Implementation Plan §4.2

## Context

JSON has no native `bigint`. `JSON.stringify(123n)` throws. Three options
for transporting `Cents` over HTTP:

1. **Number:** `{ amount: 12345 }`. Breaks at 2^53 cents (~$90 trillion);
   floating-point hazards for arithmetic at any scale; can't survive a
   client-side `JSON.parse`/`JSON.stringify` round-trip without precision
   loss for amounts near JS's `Number.MAX_SAFE_INTEGER`.
2. **String-encoded bigint:** `{ amount_minor: "12345", currency: "USD" }`.
   Lossless at any scale; matches Stripe, Wise, Mercury, Brex conventions.
3. **Object split:** `{ value: { whole: 123, fraction: 45 }, currency: "USD" }`.
   Verbose; adds parsing logic on both sides.

## Decision

Wire format is `{ amount_minor: string, currency: string }`. The string
matches `/^-?\d+$/`. Zod schemas transform `string → bigint` inbound and
`bigint → string` outbound at the HTTP boundary (Hono routes via
`@hono/zod-openapi`). Client-side, the OpenAPI codegen wraps fetch with the
same transform; the React app sees `Cents` (bigint), never strings or
numbers.

## Consequences

- **Positive:** survives any precision; matches industry convention;
  trivially mappable to Stripe/Wise/Mercury responses.
- **Negative:** all consumers must parse before doing math (a one-time
  cost paid by the OpenAPI codegen).
- **Mitigations:** the codegen handles the transform once; no caller writes
  it manually.

## Revisit if

- Never. This decision is on the same robustness tier as "use UTF-8."
