#!/bin/sh
# Runs the built extension in one version of Directus and checks the item form in a browser. Needs
# Docker on Linux. BROWSER is the path of a Chromium, or empty for the one of Playwright.
# Usage: run.sh DIRECTUS_VERSION PORT [SCREENSHOT_FOLDER]
set -eu
cd "$(dirname "$0")/.."
version=$1 port=$2 name=birchseek-directus-$2
work=$(mktemp -d)
trap 'docker rm -f "$name" >/dev/null 2>&1; rm -rf "$work"' EXIT
mkdir -p "$work/seo-check"
cp -r dist package.json "$work/seo-check/"
chmod -R a+rX "$work"
docker run -d --label fleet=1 --network host --name "$name" -v "$work:/directus/extensions:ro" \
  -e PORT="$port" -e PUBLIC_URL="http://127.0.0.1:$port" -e SECRET=test -e TELEMETRY=false \
  -e DB_CLIENT=sqlite3 -e DB_FILENAME=/directus/database/test.db \
  -e ADMIN_EMAIL=admin@example.com -e ADMIN_PASSWORD=northfield-desk "directus/directus:$version" >/dev/null
for _ in $(seq 120); do
  curl -s -m 2 "http://127.0.0.1:$port/server/ping" | grep -q pong && break
  sleep 1
done
node test/e2e.mjs "http://127.0.0.1:$port" "${3:-}" || { docker logs "$name" 2>&1 | tail -30; exit 1; }
echo "ok: Directus $version"
