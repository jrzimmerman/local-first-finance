# ADR-007: Drizzle ORM over raw `better-sqlite3` queries

- **Status:** Accepted
- **Date:** 2026-05-23
- **Companion:** PRD §11, Implementation Plan §0.3 + Phase 1

## Context

Options for accessing SQLite from a TypeScript codebase:

| Option                                  | Pros                                                                                                                                                                                                   | Cons                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Raw `better-sqlite3` + hand-written SQL | Smallest deps; full control                                                                                                                                                                            | Migration runner is on us; renames are silent runtime failures; no branded-type enforcement at the column boundary |
| **Drizzle ORM + drizzle-kit**           | Schema-as-code with branded TS types end-to-end; `drizzle-kit generate/migrate` covers migrations; thin SQL builder (no lazy loading, no n+1 magic); `sql\`...\`` escape hatch for FTS5/triggers/views | One more dep; SQL emitted is slightly less hand-tunable                                                            |
| Prisma                                  | Mature; great DX                                                                                                                                                                                       | Heavy runtime; codegen artifacts at deploy; less SQLite-idiomatic                                                  |
| Kysely                                  | Type-safe query builder; SQL-first                                                                                                                                                                     | No migration runner included                                                                                       |
| Knex                                    | Mature; well-known                                                                                                                                                                                     | Migration runner adequate, but TS types are bolted on, not native                                                  |

## Decision

Use Drizzle ORM + drizzle-kit. The deciding factors:

1. **Branded types end-to-end.** Drizzle's column types align with the
   monorepo's brand types (`Cents`, `AccountId`, ...). TypeScript rejects
   passing `number` to a `bigint` column at compile time, which is the
   cheapest way to enforce PRD §6.11's no-floats rule. Custom column
   transformers wire `_minor INTEGER` ↔ `Cents` and `_decimal TEXT` ↔
   `DecimalString`.
2. **`drizzle-kit generate` and `drizzle-kit migrate`** mean we don't write
   or maintain a migration runner. Every migration is reviewed as SQL
   under `packages/storage/migrations/` before merge.
3. **Thin SQL builder, not an ORM.** No lazy loading; no implicit joins; no
   n+1 traps. Every query maps 1:1 to emitted SQL.
4. **`sql\`...\`` escape hatch** handles FTS5 virtual tables, triggers,
   views, and any SQLite feature Drizzle doesn't model directly.
5. **Refactor-friendly.** Renaming a column triggers TS compile errors at
   every call site, not silent runtime failures.
6. **Performance:** within 1–3 % of raw `better-sqlite3` because Drizzle
   compiles to prepared statements through the same driver.

## Consequences

- **Positive:** schema is the source of truth; types follow; migrations are
  reviewed; renames are safe; FTS5 still in reach.
- **Negative:** one more package to update; Drizzle's SQLite support could
  regress (low risk).
- **Mitigations:** every query escape-hatched with `sql\`...\``is reviewed
twice; SQLite-specific features (FTS5, triggers, views) live in custom
migrations written via`drizzle-kit generate --custom`.

## Revisit if

- A hot path identifies measurable Drizzle overhead (unlikely; if so, drop
  to raw `better-sqlite3` for that one query).
- Drizzle's SQLite driver regresses materially.
