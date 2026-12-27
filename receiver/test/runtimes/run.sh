#!/bin/sh
# Runs the delivery suite on Node 20, Deno, Bun and workerd at the same time. The runtimes come from
# npm, into a temporary folder. Run it after a build of the package.
set -u
cd "$(dirname "$0")"
here=$PWD
tools=$(mktemp -d)
trap 'rm -rf "$tools"' EXIT
export WRANGLER_SEND_METRICS=false DENO_NO_UPDATE_CHECK=1
# These packages fetch their program in an install script.
echo '{"private":true,"allowScripts":{"node":true,"deno":true,"bun":true,"workerd":true,"esbuild":true}}' >"$tools/package.json"
(cd "$tools" && npm install --no-audit --no-fund node@20 deno bun wrangler >/dev/null) || exit 1
check() (
  name=$1 port=$2; shift 2
  export PORT=$port PATH="$PATH:$tools/node_modules/.bin"
  "$@" >"$tools/$port.log" 2>&1 & server=$!
  trap 'pkill -P $server 2>/dev/null; kill $server 2>/dev/null' EXIT
  address=http://127.0.0.1:$port
  for _ in $(seq 40); do
    curl -s -o /dev/null -m 2 "$address/images" && break
    sleep 1
  done
  out=$(node ../../../tools/deliver.mjs --url "$address/" --secret whsec_test --suite 2>&1) && state=ok || state=FAIL
  images=$(curl -s "$address/images")
  [ "${images:-0}" -gt 0 ] 2>/dev/null || state="FAIL, no image copied"
  echo "$state: $name, ${images:-0} images"
  [ "$state" = ok ] || { echo "$out"; tail -20 "$tools/$port.log"; exit 1; }
)
check "Node $("$tools/node_modules/.bin/node" -v)" 8791 "$tools/node_modules/.bin/node" node.js & a=$!
check Deno 8792 deno run --allow-net --allow-read --allow-env deno.js & b=$!
check Bun 8793 bun run worker.js & c=$!
check workerd 8794 wrangler dev "$here/worker.js" --port 8794 --compatibility-date 2026-06-01 & d=$!
code=0
for job in $a $b $c $d; do wait $job || code=1; done
exit $code
