#!/usr/bin/env bash
# scripts/pre-commit.sh — secrets / financial-PII guard
#
# Rejects any staged file that looks like a real bank statement or local
# database, unless it lives under fixtures/sanitized/. Runs after
# lint-staged so style fixes are applied first.
#
# This is the LAST line of defense before a commit lands; CI gitleaks is the
# absolute last line of defense.

set -euo pipefail

# ----- 1. Block forbidden filename patterns outside fixtures/sanitized -----
#
# We treat the following as "real financial data" regardless of contents:
#   *.ofx *.qfx *.qbo *.qif *.csv *.sqlite *.sqlite3 *.db
# An allowlist exists for fixtures/sanitized/**.
FORBIDDEN_PATTERN='\.(ofx|qfx|qbo|qif|csv|sqlite|sqlite3|db|duckdb|parquet)$'
ALLOWED_PREFIX='fixtures/sanitized/'

# Get staged files in null-delimited form to handle spaces safely.
STAGED_FILES="$(git diff --cached --name-only --diff-filter=ACMRTUXB)"

if [ -z "${STAGED_FILES}" ]; then
  exit 0
fi

VIOLATIONS=""
while IFS= read -r file; do
  [ -z "${file}" ] && continue
  if [[ "${file}" =~ ${FORBIDDEN_PATTERN} ]]; then
    if [[ "${file}" != ${ALLOWED_PREFIX}* ]]; then
      VIOLATIONS+="  ${file}"$'\n'
    fi
  fi
done <<< "${STAGED_FILES}"

if [ -n "${VIOLATIONS}" ]; then
  printf '\n\033[31mERROR: refusing to commit files that look like real financial data:\033[0m\n'
  printf '%s' "${VIOLATIONS}"
  printf '\nIf this is a sanitized fixture, move it under fixtures/sanitized/ and try again.\n'
  printf 'If this is a false positive, edit scripts/pre-commit.sh.\n\n'
  exit 1
fi

# ----- 2. Block accidentally-staged .env files -----
ENV_VIOLATIONS=""
while IFS= read -r file; do
  [ -z "${file}" ] && continue
  base="$(basename "${file}")"
  case "${base}" in
    .env|.env.local|.env.development|.env.production|.env.test)
      ENV_VIOLATIONS+="  ${file}"$'\n'
      ;;
  esac
done <<< "${STAGED_FILES}"

if [ -n "${ENV_VIOLATIONS}" ]; then
  printf '\n\033[31mERROR: refusing to commit .env files (only .env.example may be committed):\033[0m\n'
  printf '%s\n' "${ENV_VIOLATIONS}"
  exit 1
fi

exit 0
