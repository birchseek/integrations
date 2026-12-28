#!/bin/sh
# Runs the end-to-end test in one version of Activepieces. Needs Docker, and `npm run build` first.
# Usage: run.sh VERSION [PORT]
set -eu
cd "$(dirname "$0")/.."
version=$1 port=${2:-8093} name=birchseek-activepieces-${2:-8093}
api=$((port + 1))
folder=$(mktemp -d)
trap 'docker rm -fv "$name" >/dev/null 2>&1; rm -rf "$folder"' EXIT
docker rm -fv "$name" >/dev/null 2>&1 || true
docker run -d --name "$name" --add-host host.docker.internal:host-gateway -p "127.0.0.1:$port:80" \
  -e AP_DB_TYPE=PGLITE -e AP_REDIS_TYPE=MEMORY -e AP_EXECUTION_MODE=UNSANDBOXED -e AP_TELEMETRY_ENABLED=false \
  -e AP_FRONTEND_URL="http://localhost:$port" -e AP_TRIGGER_DEFAULT_POLL_INTERVAL=1 \
  -e AP_ENCRYPTION_KEY="$(openssl rand -hex 16)" -e AP_JWT_SECRET="$(openssl rand -hex 32)" \
  "ghcr.io/activepieces/activepieces:$version" >/dev/null

# The package that npm gets, with the address of the mock API.
npm pack --ignore-scripts --silent --pack-destination "$folder" >/dev/null
tar -xzf "$folder"/*.tgz -C "$folder"
perl -pi -e "s#https://api.birchseek.com/v1/api#http://host.docker.internal:$api/v1/api#g" "$folder/package/dist/index.js"
tar -czf "$folder/mock.tgz" -C "$folder" package

for _ in $(seq 60); do
  curl -s -m 2 "http://127.0.0.1:$port/api/v1/flags" | grep -q '{' && break
  [ "$(docker inspect -f '{{.State.Running}}' "$name")" = true ] || break
  sleep 1
done
node test/e2e.mjs "http://127.0.0.1:$port" "$folder/mock.tgz" "$api" || { docker logs "$name" 2>&1 | grep -v '"level":"info"' | tail -30 | cut -c1-600; exit 1; }
