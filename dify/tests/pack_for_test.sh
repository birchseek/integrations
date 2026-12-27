#!/bin/sh
# Packs the plugin with the address of the stand-in API in place of the real one.
# Usage: pack_for_test.sh DIFY_CLI API_ORIGIN OUTPUT
set -eu
cli=$(realpath "$1") origin=$2 output=$3
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R "$(dirname "$0")/.." "$work/birchseek"
rm -rf "$work/birchseek/build"
sed -i.bak "s|^API_URL = .*|API_URL = \"$origin/v1/api\"|" "$work/birchseek/birchseek_api/client.py"
rm "$work/birchseek/birchseek_api/client.py.bak"
"$cli" plugin package "$work/birchseek" -o "$output"
