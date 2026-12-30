#!/bin/sh
# Builds a test site with one version of a tool and compares the report and llms.txt. The site lives
# in a temporary folder and gets the packed packages.
# Usage: run.sh plain VITE
#        run.sh vitepress VITEPRESS
#        run.sh sveltekit KIT ADAPTER_STATIC VITE SVELTE VITE_PLUGIN_SVELTE
# Without arguments it tests the oldest and the newest supported versions.
set -eu
repo=$(cd "$(dirname "$0")/../.." && pwd)
if [ $# -eq 0 ]; then
  for args in "plain 5.0.0" "plain 6.0.0" "plain 7.0.0" "plain 8" "vitepress 1.0.0" "vitepress 1" "vitepress next" \
    "sveltekit 2.0.0 3.0.0 5.0.8 4.2.8 3.0.1" "sveltekit 2 3 8 5 7" "sveltekit 3 4 8 5 7"; do
    # shellcheck disable=SC2086
    sh "$0" $args
  done
  exit
fi
tool=$1 version=$2
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export CI=1 NO_COLOR=1
cp -r "$repo/vite/test/sites/$tool" "$work/site"
for name in checks vite; do (cd "$repo/$name" && npm pack --silent --ignore-scripts --pack-destination "$work" >/dev/null); done
cd "$work/site"
echo '{"private":true,"type":"module"}' >package.json
output=dist
case $tool in
  plain) set -- "vite@$2" ;;
  vitepress) set -- "vitepress@$2" "vue@3"; output=.vitepress/dist ;;
  sveltekit)
    case $2 in
      2*) mv kit2.svelte.config.js svelte.config.js; mv kit2.vite.config.js vite.config.js ;;
      *) mv kit3.vite.config.js vite.config.js ;;
    esac
    rm -f kit*.config.js
    set -- "@sveltejs/kit@$2" "@sveltejs/adapter-static@$3" "vite@$4" "svelte@$5" "@sveltejs/vite-plugin-svelte@$6"
    output=build ;;
esac
npm install --silent --no-audit --no-fund "$@" "$work"/*.tgz
build() { if [ "$tool" = vitepress ]; then npx vitepress build; else npx vite build; fi; }

# Compares one build. Usage: compare NAME
compare() {
  rm -rf "$output"
  build >build.log 2>&1 || { cat build.log; exit 1; }
  test "$(grep -c 'Checked [0-9]* page' build.log)" = 1 || { cat build.log; echo "not one report"; exit 1; }
  awk '/^\[@birchseek/ { on = 1 } on && /^[^[ ]/ { on = 0 } on' build.log | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}' >report.txt
  diff "$repo/vite/test/expected/$1.txt" report.txt
  diff "$repo/vite/test/expected/$1.llms.txt" "$output/llms.txt"
}
compare "$tool"
case $tool in
  plain) BUILDER=1 compare plain ;;
  vitepress) CLEAN=1 compare vitepress-clean; grep -q 'The build of the site ends' build.log ;;
esac
if FAIL_ON=error build >fail.log 2>&1; then echo "failOn did not fail the build"; exit 1; fi
grep -q '`failOn` is "error"' fail.log
echo "ok: $tool $(node -p "require('./node_modules/$(echo "$1" | sed 's/@[^@]*$//')/package.json').version") with Vite $(node -p "require(require.resolve('vite/package.json', { paths: ['./node_modules/vitepress', '.'] })).version")"
