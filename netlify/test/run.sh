#!/bin/sh
# Builds the test site with one version of Netlify Build and compares the report and llms.txt. The
# site lives in a temporary folder and gets the packed packages.
# Usage: run.sh NETLIFY_BUILD_VERSION
set -eu
version=$1
repo=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export NO_COLOR=1 URL=https://example.com
cp -r "$repo/netlify/test/site" "$work/site"
for name in checks netlify; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
mkdir "$work/tool"
(cd "$work/tool" && echo '{"private":true}' >package.json && npm install --silent --no-audit --no-fund "@netlify/build@$version")
cd "$work/site"
echo '{"private":true}' >package.json
npm install --silent --no-audit --no-fund "$work"/*.tgz
build() { "$work/tool/node_modules/.bin/netlify-build" --offline --cwd "$work/site"; }

build >build.log 2>&1 || { cat build.log; exit 1; }
# Netlify writes empty lines with an invisible character.
report() { sed 's/\xe2\x80\x8b//g' build.log | awk "$1" | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}'; }
report '/^Checked / { on = 1 } /^\(|^Summary/ { on = 0 } on' >report.txt
diff "$repo/netlify/test/expected/report.txt" report.txt
report '/: SEO check$/ { on = 1 } /^Netlify Build Complete/ { on = 0 } on' >summary.txt
diff "$repo/netlify/test/expected/summary.txt" summary.txt
diff "$repo/netlify/test/expected/llms.txt" dist/llms.txt

sed -i.bak 's/llmsTxt = true/failOn = "error"/' netlify.toml
if build >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q '`failOn` is "error"' fail.log
sed -i.bak 's/failOn = "error"/failOn = "errors"/' netlify.toml
if build >wrong.log 2>&1; then echo "a wrong word did not fail the build"; exit 1; fi
grep -q '`failOn` is "errors". Use error, warning, notice.' wrong.log
echo "ok: Netlify Build $(node -p "require('$work/tool/node_modules/@netlify/build/package.json').version")"
