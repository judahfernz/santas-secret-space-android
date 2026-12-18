#!/bin/bash
# Local test copy of Santa's Secret Space with a stand-in database (PGlite), fake email and fake AI, seeded with
# test groups, Secret Santas and games. Used by the nightly UI check. Never deploy the test copy: it is patched.
# Usage: bash scripts/ui-check/setup.sh <app source dir>      (then: bash scripts/ui-check/sync.sh <app source dir> after edits)
set -e
APP=$(cd "$1" && pwd); KIT=$(cd "$(dirname "$0")" && pwd); W=${UI_WORK:-/tmp/ui-check}; export UI_WORK=$W
mkdir -p "$W/harness" "$W/fonts" "$W/shots" "$W/app"
cp "$KIT/shim.mjs" "$W/harness/"
cd "$W/harness" && [ -d node_modules/@electric-sql/pglite ] || { npm init -y >/dev/null; npm i -q --no-audit --no-fund @electric-sql/pglite@0.6.1; }
cd "$W/fonts" && for p in figtree mountains-of-christmas jost fredoka marcellus; do [ -d fontsource-$p-5.3.0 ] || { npm pack -q @fontsource/$p@5.3.0 >/dev/null && mkdir -p fontsource-$p-5.3.0 && tar xzf fontsource-$p-5.3.0.tgz -C fontsource-$p-5.3.0; }; done
bash "$KIT/sync.sh" "$APP"
cd "$W/app" && npm install --no-audit --no-fund -q
cp "$KIT/fake-neon.cjs" node_modules/@neondatabase/serverless/index.js
cp "$KIT/fake-neon.mjs" node_modules/@neondatabase/serverless/index.mjs
bash "$KIT/restart.sh"
