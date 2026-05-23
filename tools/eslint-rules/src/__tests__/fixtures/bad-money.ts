// This file deliberately violates the `no-number-money` rule.
// It is referenced by the Phase 0 exit-criteria smoke test to assert
// the rule is wired into the root eslint.config.ts.
//
// DO NOT FIX. If lint passes on this file, the custom rule is not enabled.
//
// Excluded from project tsconfig builds via `**/__tests__/fixtures/**`.

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const amount: number = 1.99;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function chargeFee(price: number): number {
  return price;
}
