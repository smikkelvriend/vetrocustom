#!/bin/sh
# Builds the fixed TizenTubeOld (see CUSTOM.md) for this repository's release:
#   out/app/                         the widget's files, from which rooting/release.cjs tizentube signs the Vetro update
#   out/TizenTubeOld-<v>-unsigned.wgt the full package, for a first install with Apps2Samsung (it signs it for the TV)
# Needs Node 20+ and zip. Run from anywhere.
set -eu
cd "$(dirname "$0")"
ROOT=$(pwd)
rm -rf out dist standalone/service/dist
(cd service && npm ci --no-audit --no-fund && npx rollup -c rollup.config.js)            # DIAL service -> dist/service.js
(cd mods && npm ci --no-audit --no-fund && npx rollup -c rollup.config.js)               # userscript   -> dist/userScript.js
(cd standalone/service && npm ci --no-audit --no-fund && npm run build)                  # service      -> standalone/service/dist/
mkdir -p out/app/service/dist
cp standalone/index.html standalone/icon.png standalone/icon_16b9.png standalone/config.xml out/app/
cp standalone/service/dist/index.js standalone/service/dist/userScript.js out/app/service/dist/
# The Old Tizen package: without the Cobalt metadata, the service not started at boot (as upstream's TizenTubeOld.wgt).
cp standalone/config.xml standalone/config.xml.keep
(cd standalone/service && node build-service.js remove-cobalt-flags)
cp standalone/config.xml out/app/config.xml
mv standalone/config.xml.keep standalone/config.xml
rm -f standalone/config.xml.bak
VERSION=$(sed -n 's/.*<widget[^>]*version="\([0-9.]*\)".*/\1/p' out/app/config.xml | head -n 1)
grep -q 'nativeID' out/app/config.xml && { echo "Cobalt flags still in config.xml" >&2; exit 1; }
(cd out/app && zip -q -r -X "$ROOT/out/TizenTubeOld-$VERSION-unsigned.wgt" .)
(cd mods && node ui/customUI.test.mjs)
echo "TizenTube $VERSION built: out/app, out/TizenTubeOld-$VERSION-unsigned.wgt"
