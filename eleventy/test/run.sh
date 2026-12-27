#!/bin/sh
# Builds the test site with one version of Eleventy and compares the report and llms.txt. The site
# lives in a temporary folder and gets the packed packages.
# Usage: run.sh ELEVENTY_VERSION
set -eu
version=$1
repo=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -r "$repo/eleventy/test/site" "$work/site"
for name in checks eleventy; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
cd "$work/site"
echo '{"private":true,"type":"module"}' >package.json
npm install --silent --no-audit --no-fund "@11ty/eleventy@$version" "$work"/*.tgz
npx @11ty/eleventy >build.log 2>&1 || { cat build.log; exit 1; }
echo "$(awk '/^\[@birchseek/ { on = 1 } /^\[11ty\]/ { on = 0 } on' build.log)" >report.txt
diff "$repo/eleventy/test/expected/report.txt" report.txt
diff "$repo/eleventy/test/expected/llms.txt" _site/llms.txt
rm -rf _site
if FAIL_ON=error npx @11ty/eleventy >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q '`failOn` is "error"' fail.log
echo "ok: Eleventy $(npx @11ty/eleventy --version)"
