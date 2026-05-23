/**
 * Phase 0 smoke tests for branded type constructors. Full property tests for
 * `parseDecimalToCents`, `multiplyDecimalToCents`, `centsToDisplay`, and
 * `roundCents` land in Phase 1.
 */

import { describe, it, expect } from "vitest";
import {
  cents,
  currency,
  decimalString,
  ZERO_CENTS,
  parseDecimalToCents,
  multiplyDecimalToCents,
  centsToDisplay,
  roundCents,
  PACKAGE_NAME,
} from "./index.js";

describe("@local-first-finance/utils-money — Phase 0 skeleton", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("@local-first-finance/utils-money");
  });

  describe("branded constructors", () => {
    it("brands a bigint as Cents", () => {
      const c = cents(123n);
      expect(typeof c).toBe("bigint");
      expect(c).toBe(123n);
    });

    it("ZERO_CENTS is 0n", () => {
      expect(ZERO_CENTS).toBe(0n);
    });

    it("rejects non-bigint in cents()", () => {
      expect(() => cents(123 as unknown as bigint)).toThrow(TypeError);
    });

    it("accepts canonical decimal strings", () => {
      expect(decimalString("1.234")).toBe("1.234");
      expect(decimalString("-0.5")).toBe("-0.5");
      expect(decimalString("0")).toBe("0");
    });

    it("rejects non-canonical decimal strings", () => {
      expect(() => decimalString("$1.23")).toThrow(TypeError);
      expect(() => decimalString("1,234.56")).toThrow(TypeError);
      expect(() => decimalString("1.")).toThrow(TypeError);
      expect(() => decimalString(".5")).toThrow(TypeError);
    });

    it("validates ISO 4217 codes", () => {
      expect(currency("USD")).toBe("USD");
      expect(() => currency("usd")).toThrow(TypeError);
      expect(() => currency("US")).toThrow(TypeError);
      expect(() => currency("USDX")).toThrow(TypeError);
    });
  });

  describe("math stubs throw with a clear message", () => {
    it("parseDecimalToCents throws", () => {
      expect(() => parseDecimalToCents("1.23")).toThrow(/not implemented/);
    });

    it("multiplyDecimalToCents throws", () => {
      expect(() => multiplyDecimalToCents(decimalString("1"), decimalString("1"))).toThrow(
        /not implemented/,
      );
    });

    it("centsToDisplay throws", () => {
      expect(() => centsToDisplay(ZERO_CENTS, currency("USD"))).toThrow(/not implemented/);
    });

    it("roundCents throws", () => {
      expect(() => roundCents(0n, 2, "half-even")).toThrow(/not implemented/);
    });
  });
});
