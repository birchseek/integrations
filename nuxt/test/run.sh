#!/bin/sh
# Generates the test site with one version of Nuxt and compares the report. The site lives in a
# temporary folder and gets the packed packages.
# Usage: run.sh NUXT_VERSION
set -eu
version=$1
repo=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export NUXT_TELEMETRY_DISABLED=1 NO_COLOR=1 CI=1
cp -r "$repo/nuxt/test/site" "$work/site"
for name in checks nuxt; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
cd "$work/site"
echo '{"private":true,"type":"module"}' >package.json
npm install --silent --no-audit --no-fund "nuxt@$version" "$work"/*.tgz
for run in "generate /base/" "build /"; do
  set -- $run
  BASE=$2 npx nuxt "$1" >build.log 2>&1 || { cat build.log; exit 1; }
  # The first line has a mark that depends on the version of Nuxt.
  echo "$(awk '/^[^ ]/ { on = 0 } /Checked [0-9]+ page/ { on = 1; sub(/^.*Checked/, "Checked") } on' build.log)" >"$1.txt"
  diff "$repo/nuxt/test/expected/$1.txt" "$1.txt"
done
if FAIL_ON=error npx nuxt generate >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q '`failOn` is "error"' fail.log
echo "ok: Nuxt $(node -p 'require("nuxt/package.json").version')"
