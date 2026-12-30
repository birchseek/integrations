#!/bin/sh
# Runs the package with a real Sanity project, whose dataset `production` holds nothing else. PLUGIN is
# the file that `npm pack` made, and SANITY_STUDIO_PROJECT the id of the project. The two parts can run
# on two computers, so that the token stays on one.
#
#   run.sh studio FOLDER SANITY_VERSION PORT             builds the Studio and serves it
#   run.sh test FOLDER STUDIO_URL [SCREENSHOT_FOLDER]    sends articles and reads the panel. Needs
#                                                        SANITY_TOKEN (Editor) and BROWSER (a Chromium)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
part=$1 folder=$2
mkdir -p "$folder"
cp -r "$here/studio/." "$folder/"
cd "$folder"
export DO_NOT_TRACK=1 SANITY_TELEMETRY_DISABLED=1
if [ "$part" = studio ]; then
  npm install --no-audit --no-fund --loglevel=error "sanity@$3" "$PLUGIN"
  npx --no-install sanity build --yes >build.log 2>&1 || { tail -40 build.log; exit 1; }
  exec npx --no-install sanity preview --port "$4" --host 127.0.0.1
fi
echo '{"private": true, "type": "module"}' >package.json
npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps "$PLUGIN" @sanity/client playwright-core
node "$here/e2e.mjs" "$3" "${4:-}"
