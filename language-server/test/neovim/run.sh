#!/bin/sh
# Checks the example site in Neovim, with the configuration of the README. The server comes from the
# packed packages.
# Usage: run.sh NEOVIM (the path of the program)
set -eu
neovim=$1
repo=$(cd "$(dirname "$0")/../../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
for name in checks language-server; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
mkdir "$work/npm" && cd "$work/npm" && echo '{"private":true}' >package.json
npm install --silent --no-audit --no-fund "$work"/*.tgz
cp -r "$repo/vscode/test/site" "$work/site" && cd "$work/site"
touch package.json
awk '/^```lua/ { on = 1; next } /^```/ { on = 0 } on' "$repo/language-server/README.md" >"$work/config.lua"
PATH="$work/npm/node_modules/.bin:$PATH" XDG_STATE_HOME="$work/state" CONFIG="$work/config.lua" \
  "$neovim" --headless --clean -l "$repo/language-server/test/neovim/test.lua"
