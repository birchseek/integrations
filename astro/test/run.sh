#!/bin/sh
# Builds the test site with one version of Astro and sends the delivery suite to its dev server and to
# its production server. The site lives in a temporary folder and gets the packed packages.
# Usage: run.sh ASTRO_VERSION NODE_ADAPTER_VERSION PORT
set -eu
version=$1 adapter=$2 port=$3
astro=node_modules/.bin/astro
repo=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
server=
# Astro 7 moves its dev server to the background when an AI agent runs it.
stop() { kill $server 2>/dev/null || true; [ "$version" -lt 7 ] || $astro dev stop >/dev/null 2>&1 || true; }
trap 'stop; rm -rf "$work"' EXIT
export ASTRO_TELEMETRY_DISABLED=1 BIRCHSEEK_SECRET=whsec_test
cp -r "$repo/astro/test/site" "$work/site"
for name in checks receiver astro; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
cd "$work/site"
npm install --silent --no-audit --no-fund "astro@$version" "@astrojs/node@$adapter" "$work"/*.tgz
wait_for() { for _ in $(seq 40); do curl -s -o /dev/null -m 2 "$1" && return; sleep 0.5; done; echo "No server at $1"; exit 1; }
suite() { node "$repo/tools/deliver.mjs" --url "$1/base/api/birchseek" --secret whsec_test --suite; }

$astro build >build.log 2>&1 || { cat build.log; exit 1; }
sed -n '/astro\] Checked/,/^[0-9:]* \[/p' build.log | sed -e 's/^[0-9][0-9:]* //' -e '/^\[build\]/d' >report.txt
diff "$repo/astro/test/expected/report.txt" report.txt
diff "$repo/astro/test/expected/llms.txt" dist/llms.txt
if FAIL_ON=error $astro build >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q 'failOn' fail.log

$astro dev --port "$port" >dev.log 2>&1 & server=$!
wait_for "http://localhost:$port/base/"
suite "http://localhost:$port" || { cat dev.log; exit 1; }
stop
$astro build >build.log 2>&1 || { cat build.log; exit 1; }
post=$(ls src/content/blog/how-to*.md)
grep -E '^(title|draft|heroImage|updatedDate|birchseekId):' "$post"
ls src/content/blog/images

SERVER=1 $astro build >build.log 2>&1 || { cat build.log; exit 1; }
HOST=127.0.0.1 PORT=$port node dist/server/entry.mjs >serve.log 2>&1 & server=$!
wait_for "http://127.0.0.1:$port/base/"
suite "http://127.0.0.1:$port" || { cat serve.log; exit 1; }
echo "ok: Astro $($astro --version)"
