#!/bin/sh
# Builds dist/plg_system_birchseek-<version>.zip and prints its SHA-256 for update.xml.
set -eu
cd "$(dirname "$0")"
version=$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' plugin/birchseek.xml)
package="$PWD/dist/plg_system_birchseek-$version.zip"
mkdir -p dist
rm -f "$package"
(cd plugin && zip -qrX "$package" . -x '.*')
echo "$package"
shasum -a 256 "$package"
