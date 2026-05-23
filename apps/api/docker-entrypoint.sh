#!/bin/sh
# apps/api/docker-entrypoint.sh
#
# Runs DB migrations before starting the API process. The CLI's `db migrate`
# command is the canonical entry point; it delegates to `drizzle-kit migrate`
# under the hood.
#
# When the migrations table is empty (fresh DB), this performs the initial
# schema creation. When there are no pending migrations, it's a fast no-op.

set -e

# Defaults match .env.example. compose.yaml overrides FINANCE_DB_PATH to
# /data/db/finance.sqlite (the bind-mounted host path).
: "${FINANCE_DB_PATH:=/data/db/finance.sqlite}"
export FINANCE_DB_PATH

DB_DIR="$(dirname "${FINANCE_DB_PATH}")"
mkdir -p "${DB_DIR}"

echo "[entrypoint] running migrations against ${FINANCE_DB_PATH}..."
# The CLI's `db migrate` lands in Phase 1. Until then we fall through.
if [ -x apps/cli/dist/index.js ] || [ -f apps/cli/dist/index.js ]; then
  node apps/cli/dist/index.js db migrate || {
    echo "[entrypoint] db migrate command not yet implemented (Phase 1)"
  }
fi

echo "[entrypoint] starting api..."
exec "$@"
