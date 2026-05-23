#!/usr/bin/env bash
# scripts/scaffold-package.sh — minimal, deterministic package init
#
# Usage:
#   scripts/scaffold-package.sh package <name>     # under packages/
#   scripts/scaffold-package.sh app <name>         # under apps/
#   scripts/scaffold-package.sh tool <name>        # under tools/
#
# Names containing a '/' are nested (e.g. `utils/money` -> packages/utils/money).
#
# This is the ONLY supported way to create a new workspace member by hand.
# We do not hand-write package.json files; this script wraps `pnpm init` and
# layers consistent scripts + tsconfig + index/test stubs on top.

set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 <package|app|tool> <name>" >&2
  exit 1
fi

TYPE="$1"
NAME="$2"
SCOPE="@local-first-finance"

case "${TYPE}" in
  package) ROOT="packages" ;;
  app)     ROOT="apps" ;;
  tool)    ROOT="tools" ;;
  *)
    echo "Unknown type '${TYPE}'. Use 'package', 'app', or 'tool'." >&2
    exit 1
    ;;
esac

# Slash-friendly: scripts/scaffold-package.sh package utils/money
DIR="${ROOT}/${NAME}"
PKG_BASENAME="$(basename "${NAME}")"
# For nested names, flatten to the basename for the npm name (utils/money -> utils-money).
PKG_NAME_SLUG="$(echo "${NAME}" | tr '/' '-')"
PKG_NAME="${SCOPE}/${PKG_NAME_SLUG}"

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="${REPO_ROOT}/${DIR}"

if [ -d "${TARGET}" ]; then
  echo "Directory ${TARGET} already exists; aborting." >&2
  exit 1
fi

mkdir -p "${TARGET}/src"
cd "${TARGET}"

# --- package.json (start from `pnpm init`, then patch) ------------------------
pnpm init >/dev/null

node -e "
  const fs = require('fs');
  const p = require('${TARGET}/package.json');
  p.name = '${PKG_NAME}';
  p.version = '0.0.0';
  p.private = true;
  p.type = 'module';
  p.main = './dist/index.js';
  p.types = './dist/index.d.ts';
  p.exports = {
    '.': {
      types: './dist/index.d.ts',
      default: './dist/index.js'
    }
  };
  p.files = ['dist'];
  p.scripts = Object.assign({}, p.scripts, {
    build: 'tsc -p tsconfig.json',
    dev: 'tsc -p tsconfig.json --watch',
    typecheck: 'tsc -p tsconfig.json --noEmit',
    lint: 'eslint .',
    test: 'vitest run',
    'test:watch': 'vitest'
  });
  delete p.scripts.test || null;
  p.scripts.test = 'vitest run';
  // Remove the auto-generated 'main: index.js' if pnpm init set one in addition to ours
  fs.writeFileSync('${TARGET}/package.json', JSON.stringify(p, null, 2) + '\n');
"

# --- tsconfig.json -----------------------------------------------------------
# Determine relative path to repo root from the target dir, so 'extends' resolves.
REL_TO_ROOT="$(node -e "
  const path = require('path');
  console.log(path.relative('${TARGET}', '${REPO_ROOT}'));
")"

cat > "${TARGET}/tsconfig.json" <<JSON
{
  "extends": "${REL_TO_ROOT}/tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "composite": true
  },
  "include": ["src/**/*"],
  "exclude": ["dist", "node_modules", "**/*.test.ts"]
}
JSON

# --- src/index.ts ------------------------------------------------------------
cat > "${TARGET}/src/index.ts" <<TS
// ${PKG_NAME} — entry stub.
// Real implementation lands in the phase that owns this package.

export const PACKAGE_NAME = "${PKG_NAME}";
TS

# --- src/index.test.ts -------------------------------------------------------
cat > "${TARGET}/src/index.test.ts" <<TS
import { describe, it, expect } from "vitest";
import { PACKAGE_NAME } from "./index.js";

describe("${PKG_NAME}", () => {
  it("exports its package name", () => {
    expect(PACKAGE_NAME).toBe("${PKG_NAME}");
  });
});
TS

echo "Scaffolded ${PKG_NAME} at ${DIR}"
