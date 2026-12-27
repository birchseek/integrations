#!/bin/sh
# Builds the test site with one version of Docusaurus and compares the report. The site lives in a
# temporary folder and gets the packed packages.
# Usage: run.sh DOCUSAURUS_VERSION REACT_VERSION [WEBPACK_VERSION]
set -eu
version=$1 react=$2
repo=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -r "$repo/docusaurus/test/site" "$work/site"
for name in checks docusaurus; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
cd "$work/site"
echo "{\"private\":true,\"overrides\":{\"webpack\":\"${3:-^5}\"}}" >package.json
npm install --silent --no-audit --no-fund "@docusaurus/core@$version" "@docusaurus/preset-classic@$version" "react@$react" "react-dom@$react" "$work"/*.tgz
npx docusaurus build >build.log 2>&1 || { cat build.log; exit 1; }
echo "$(awk '/^\[@birchseek/ { on = 1 } /^\[(INFO|SUCCESS|WARNING)\]/ { on = 0 } on' build.log)" >report.txt
diff "$repo/docusaurus/test/expected/report.txt" report.txt
if FAIL_ON=error npx docusaurus build >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q '`failOn` is "error"' fail.log
echo "ok: Docusaurus $(npx docusaurus --version)"
