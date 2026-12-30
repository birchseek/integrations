#!/bin/sh
# Runs the plugin in one version of Payload on Linux: drafts, publishing at once, and a collection
# without drafts, at the same time. The folder has the packages of that version in `node_modules`.
# PLUGIN is the file that `npm pack` made. BROWSER is the path of a Chromium.
# The database is SQLite. With POSTGRES (postgres://user:password@host:port) it is Postgres, and that
# server has the empty databases drafts, publish and plain.
# Usage: PLUGIN=... BROWSER=... run.sh FOLDER PORT [SCREENSHOT_FOLDER]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
folder=$1 port=$2 shots=${3:-}
cd "$folder"
export NEXT_TELEMETRY_DISABLED=1
rm -rf .next media src ./*.db
cp -r "$here/app/." .
npm install --no-save --no-audit --no-fund --legacy-peer-deps "$PLUGIN" playwright-core >/dev/null
CASE=drafts npx payload generate:importmap >/dev/null
grep -q "payload-plugin/client" "src/app/(payload)/admin/importMap.js"
for case in drafts publish plain; do
  CASE=$case NODE_ENV=development npx payload run src/seed.ts >"seed-$case.log" 2>&1 &
done
CASE=drafts npx next build >build.log 2>&1 || { tail -40 build.log; exit 1; }
wait
pids=
trap 'kill $pids 2>/dev/null || true' EXIT
serve() {
  CASE=$1 PUBLISH=$2 SITE="http://127.0.0.1:$3" NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$3" >"$1.log" 2>&1 &
  pids="$pids $!"
}
serve drafts 0 "$port"
serve publish 1 "$((port + 1))"
serve plain 0 "$((port + 2))"
tests=
i=0
for case in drafts publish plain; do
  node "$here/e2e.mjs" "$case" "http://127.0.0.1:$((port + i))" "$shots" >"e2e-$case.log" 2>&1 &
  tests="$tests $case:$!"
  i=$((i + 1))
done
failed=0
for test in $tests; do
  case=${test%%:*}
  if wait "${test##*:}"; then echo "ok: $case"; else failed=1; echo "FAIL: $case"; tail -30 "e2e-$case.log" "$case.log"; fi
done
exit $failed
