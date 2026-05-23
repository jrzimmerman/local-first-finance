/**
 * Unit tests for the `no-number-money` rule.
 *
 * Uses @typescript-eslint/rule-tester. We only test the AST-level rule logic
 * here; integration with the root eslint.config.ts is covered by a CI fixture
 * that lints a deliberately-bad file and expects a non-zero exit code
 * (see Phase 0 exit criteria).
 */

import { RuleTester } from "@typescript-eslint/rule-tester";
import { afterAll, describe, it } from "vitest";
import { noNumberMoney } from "./no-number-money.js";

// Bridge @typescript-eslint/rule-tester (which uses Mocha's globals) to vitest.
RuleTester.afterAll = afterAll;
RuleTester.it = it;
RuleTester.itOnly = it.only;
RuleTester.describe = describe;

const ruleTester = new RuleTester();

ruleTester.run("no-number-money", noNumberMoney, {
  valid: [
    // bigint is OK
    "const amount: bigint = 0n;",
    // branded Cents type
    "const balance: Cents = 0n as Cents;",
    // string (DecimalString) is OK for quantities/prices
    "const price: string = '12.34';",
    // unrelated identifiers can be `number`
    "const count: number = 3;",
    "function f(retries: number) { return retries; }",
    // interface members with bigint
    "interface T { amount_minor: bigint; }",
  ],
  invalid: [
    {
      code: "const amount: number = 1.99;",
      errors: [{ messageId: "noNumberMoney" }],
    },
    {
      code: "const balance: number = 0;",
      errors: [{ messageId: "noNumberMoney" }],
    },
    {
      code: "function f(price: number) { return price; }",
      errors: [{ messageId: "noNumberMoney" }],
    },
    {
      code: "interface Tx { amount_minor: number; }",
      errors: [{ messageId: "noNumberMoney" }],
    },
    {
      code: "class A { fee: number = 0; }",
      errors: [{ messageId: "noNumberMoney" }],
    },
  ],
});
