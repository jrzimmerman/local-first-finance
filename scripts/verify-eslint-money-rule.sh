#!/usr/bin/env bash
# scripts/verify-eslint-money-rule.sh
#
# Phase 0 exit-criteria check: assert the custom `no-number-money` ESLint
# rule fires on a deliberately-bad fixture file.
#
# Exits 0 if the rule fires (expected non-zero from eslint).
# Exits 1 if the rule does NOT fire (the wiring is broken).

set -u

FIXTURE="tools/eslint-rules/src/__tests__/fixtures/bad-money.ts"

if pnpm exec eslint --no-config-lookup --rulesdir /dev/null "$FIXTURE" >/dev/null 2>&1; then
  : # forced fall-through; we'll do the real check below
fi

# Use the project's flat config but explicitly INCLUDE the ignored fixture
# via --no-warn-ignored and --no-ignore.
OUTPUT="$(pnpm exec eslint --no-ignore "$FIXTURE" 2>&1 || true)"

if echo "$OUTPUT" | grep -q "local-first-finance/no-number-money"; then
  echo "OK — no-number-money rule fires on $FIXTURE"
  exit 0
else
  echo "FAIL — no-number-money rule did not fire on $FIXTURE"
  echo "Output was:"
  echo "$OUTPUT"
  exit 1
fi
