#!/bin/sh
# Writes the package for WordPress.org: dist/birchseek.<version>.zip with the folder birchseek/ in it.
set -eu
cd "$(dirname "$0")"
version=$(sed -n 's/^ \* Version: *//p' birchseek/birchseek.php)
grep -q "^Stable tag: $version\$" birchseek/readme.txt || { echo "readme.txt has another version than $version" >&2; exit 1; }
grep -q "^const VERSION     = '$version';" birchseek/birchseek.php || { echo "VERSION is not $version" >&2; exit 1; }
mkdir -p dist
rm -f "dist/birchseek.$version.zip"
zip -qrX "dist/birchseek.$version.zip" birchseek -x '*.DS_Store'
echo "$PWD/dist/birchseek.$version.zip"
