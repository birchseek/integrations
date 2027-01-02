#!/bin/sh
# Runs the end-to-end test in one version of Strapi. The folder has the packages of that version in
# `node_modules`: npm install @strapi/strapi@VERSION better-sqlite3 react@18 react-dom@18
# react-router-dom@6 styled-components@6. Needs Docker on Linux, and a build of the plugin.
# Usage: run.sh FOLDER PORT [keep]
set -eu
cd "$(dirname "$0")/.."
folder=$1 port=$2 name=birchseek-strapi-$2
docker rm -f "$name" >/dev/null 2>&1 || true
rm -rf "$folder/.tmp" "$folder/config" "$folder/src" "$folder/public" "$folder/.strapi" "$folder/node_modules/@birchseek"
cp -r test/app/. "$folder/"
plugin=$folder/node_modules/@birchseek/strapi-plugin
mkdir -p "$plugin"
cp -r dist package.json "$plugin/"
grep -q strapi-plugin "$folder/package.json" || sed -i 's|"dependencies":{|"dependencies":{"@birchseek/strapi-plugin":"*",|' "$folder/package.json"
docker run -d --label fleet=1 --network host --name "$name" -u "$(id -u):$(id -g)" -e HOME=/tmp -e PORT="$port" -e STRAPI_TELEMETRY_DISABLED=true -e NODE_ENV=production -v "$folder:/app" -w /app node:26-slim sh -c "node_modules/.bin/strapi build && node_modules/.bin/strapi start" >/dev/null
[ "${3:-}" = keep ] || trap 'docker rm -f "$name" >/dev/null' EXIT
for _ in $(seq 90); do
  curl -s -o /dev/null -m 2 "http://127.0.0.1:$port/_health" && break
  sleep 1
done
node test/e2e.mjs "http://127.0.0.1:$port" || { docker logs "$name" 2>&1 | tail -40; exit 1; }
