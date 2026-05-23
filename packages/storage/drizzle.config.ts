/**
 * drizzle-kit configuration.
 *
 * Schema files live under `src/schema/` (one file per aggregate, as
 * implementation Plan §1.2 directs). Generated migrations land under
 * `migrations/`, committed to the repo.
 *
 * Run `pnpm -F @local-first-finance/storage exec drizzle-kit generate --name <slug>`
 * to produce a new migration. The Phase 1 work creates the initial
 * `0000_initial.sql` migration from the Drizzle schema.
 */

import { defineConfig } from "drizzle-kit";

const dbPath = process.env["FINANCE_DB_PATH"] ?? "../../data/db/finance.sqlite";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: {
    url: dbPath,
  },
  // Strict mode emits stricter SQL and surfaces ambiguous diffs as errors.
  strict: true,
  // Verbose output is useful while the schema is in flux during Phase 1.
  verbose: true,
});
