/**
 * Drizzle schema barrel.
 *
 * Each aggregate gets its own file under `./schema/<aggregate>.ts` in
 * Phase 1 (per implementation Plan §1.2). The barrel re-exports them all
 * so `drizzle.config.ts` only needs to point at this single file.
 *
 * Phase 0 leaves this empty by design — the storage package's job in
 * Phase 0 is solely to install drizzle and lay out the directory.
 */

// Re-export aggregate schemas here in Phase 1, e.g.:
//
//   export * from "./institution.js";
//   export * from "./account.js";
//   export * from "./transaction.js";
//   ...
