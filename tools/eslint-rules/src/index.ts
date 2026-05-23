/**
 * @local-first-finance/eslint-rules
 *
 * Custom ESLint rules enforcing the project's invariants.
 *
 * See PRD §6.11 ("Numeric Discipline") and ADR-005 ("No decimal library v1").
 */

import { noNumberMoney } from "./rules/no-number-money.js";

// ESLint plugin object — wire up in `eslint.config.ts` via `plugins`.
export const plugin = {
  meta: {
    name: "@local-first-finance/eslint-rules",
    version: "0.0.0",
  },
  rules: {
    "no-number-money": noNumberMoney,
  },
};

export { noNumberMoney };
export const PACKAGE_NAME = "@local-first-finance/eslint-rules";

export default plugin;
