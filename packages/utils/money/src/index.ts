/**
 * @local-first-finance/utils-money — Phase 0 skeleton.
 *
 * Full implementations + property tests land in Phase 1 (see implementation
 * plan §1.2). This file exposes:
 *   - Branded types: `Cents`, `DecimalString`, `Currency`
 *   - Stub functions: `parseDecimalToCents`, `multiplyDecimalToCents`,
 *     `centsToDisplay`, `roundCents`
 *
 * Stubs throw so any accidental Phase-0 use blows up loud rather than
 * silently corrupting data.
 *
 * See PRD §6.11 ("Numeric Discipline") and ADR-005 ("No decimal library v1").
 */

// -----------------------------------------------------------------------------
// Branded types
// -----------------------------------------------------------------------------

declare const CentsBrand: unique symbol;
declare const DecimalStringBrand: unique symbol;
declare const CurrencyBrand: unique symbol;

/**
 * Integer minor units (e.g., USD cents). Always `bigint`; never `number`.
 * Construct only via the helpers in this package — never via a plain cast
 * (lint rule `no-number-money` enforces this for variables named like money).
 */
export type Cents = bigint & { readonly [CentsBrand]: never };

/**
 * Canonical decimal string, e.g., `"12.3456"` or `"-1.0"`. Used for share
 * counts, prices, percentages — anything that needs more than two decimal
 * places. Never store these as `number`.
 */
export type DecimalString = string & { readonly [DecimalStringBrand]: never };

/**
 * ISO 4217 currency code, branded.
 */
export type Currency = string & { readonly [CurrencyBrand]: never };

// Convenience zero.
export const ZERO_CENTS = 0n as Cents;

// -----------------------------------------------------------------------------
// Constructors (validating, not branded casts)
// -----------------------------------------------------------------------------

/** Validate and brand a `bigint` as `Cents`. */
export function cents(value: bigint): Cents {
  if (typeof value !== "bigint") {
    throw new TypeError(`cents(value): expected bigint, got ${typeof value}`);
  }
  return value as Cents;
}

/** Validate and brand a string as a `DecimalString`. */
export function decimalString(value: string): DecimalString {
  if (typeof value !== "string" || !/^-?\d+(\.\d+)?$/.test(value)) {
    throw new TypeError(`decimalString: invalid canonical decimal: ${value}`);
  }
  return value as DecimalString;
}

/** Validate and brand an ISO 4217 code. */
export function currency(code: string): Currency {
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new TypeError(`currency: expected ISO 4217 3-letter code, got ${code}`);
  }
  return code as Currency;
}

// -----------------------------------------------------------------------------
// Math helpers — Phase 0 stubs.
// -----------------------------------------------------------------------------

/**
 * Parse a human-typed decimal string (with optional `$`, commas, accountants'
 * parens) to `Cents`. Phase 1 implements; Phase 0 throws.
 */
export function parseDecimalToCents(_input: string): Cents {
  throw new Error("parseDecimalToCents: not implemented until Phase 1");
}

/**
 * Multiply a quantity by a price (both canonical decimal strings) and return
 * an exact `Cents` value via bigint mantissa multiply + banker's rounding.
 * Phase 1 implements; Phase 0 throws.
 */
export function multiplyDecimalToCents(_qty: DecimalString, _price: DecimalString): Cents {
  throw new Error("multiplyDecimalToCents: not implemented until Phase 1");
}

/**
 * Format `Cents` for display via `Intl.NumberFormat`. Phase 1 implements;
 * Phase 0 throws.
 */
export function centsToDisplay(
  _value: Cents,
  _currencyCode: Currency,
  _opts?: { locale?: string; minimumFractionDigits?: number; maximumFractionDigits?: number },
): string {
  throw new Error("centsToDisplay: not implemented until Phase 1");
}

/**
 * Round a bigint at the given scale using banker's rounding. Phase 1
 * implements; Phase 0 throws.
 */
export function roundCents(_value: bigint, _scale: number, _mode: "half-even"): Cents {
  throw new Error("roundCents: not implemented until Phase 1");
}

// Sentinel export for the scaffold-package-generated test.
export const PACKAGE_NAME = "@local-first-finance/utils-money";
