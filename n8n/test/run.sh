#!/bin/sh
# Runs the end-to-end test in one version of n8n. Needs Docker on Linux, and a build of the package.
# Usage: run.sh VERSION PORT [keep]
# With BIRCHSEEK_API, BIRCHSEEK_SEED and BIRCHSEEK_STATE it also tests the action node, see api.mjs.
set -eu
cd "$(dirname "$0")/.."
version=$1 port=$2 name=birchseek-n8n-$2
folder=$(mktemp -d)
package=$folder/nodes/node_modules/n8n-nodes-birchseek
mkdir -p "$package"
cp -r dist package.json "$package/"
echo '{"name":"installed-nodes","private":true,"dependencies":{"n8n-nodes-birchseek":"*"}}' >"$folder/nodes/package.json"
[ -z "${BIRCHSEEK_API:-}" ] || sed -i "s#https://api.birchseek.com/v1/api#$BIRCHSEEK_API#" "$package"/dist/nodes/BirchSeek/api.js "$package"/dist/credentials/BirchSeekApi.credentials.js
chmod -R a+rwX "$folder"
docker rm -f "$name" >/dev/null 2>&1 || true
# The process runs as the owner of the folder.
docker run -d --label fleet=1 --network host --name "$name" -u "$(id -u):$(id -g)" -e HOME=/home/node -e N8N_PORT="$port" -e N8N_LISTEN_ADDRESS=127.0.0.1 -e N8N_RUNNERS_BROKER_PORT="$((port + 1000))" -e N8N_DIAGNOSTICS_ENABLED=false -e N8N_VERSION_NOTIFICATIONS_ENABLED=false -e N8N_SECURE_COOKIE=false -v "$folder:/home/node/.n8n" "docker.n8n.io/n8nio/n8n:$version" >/dev/null
[ "${3:-}" = keep ] || trap 'docker rm -f "$name" >/dev/null; rm -rf "$folder"' EXIT
for _ in $(seq 90); do
  curl -s -m 2 "http://127.0.0.1:$port/rest/settings" | grep -q '"data"' && break
  sleep 1
done
{ node test/e2e.mjs "http://127.0.0.1:$port" && { [ -z "${BIRCHSEEK_API:-}" ] || node test/api.mjs "http://127.0.0.1:$port"; }; } || { docker logs "$name" 2>&1 | tail -40; exit 1; }
