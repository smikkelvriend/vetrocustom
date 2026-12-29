#!/bin/sh
# Builds this repository's TizenTubeOld (whoisjayd's maintained "tube" fork of TizenTube, with the fixes in CUSTOM.md):
#   out/app/                          the widget's files, from which rooting/release.cjs tizentube signs the Vetro update
#   out/TizenTubeOld-<v>-unsigned.wgt the full package, for a first install with Apps2Samsung (it signs it for the TV)
# Runs the fork's whole test suite (with this repository's tests/playerBar.test.mjs). Needs Node 20+ and zip. Run from anywhere.
set -eu
cd "$(dirname "$0")"
ROOT=$(pwd)
NPM_CI="npm ci --no-audit --no-fund --engine-strict=false"   # the fork pins Node 22.23.5; the release runner may differ
rm -rf out dist standalone/service/dist standalone/service/transpiled
node scripts/sync-version.js                                                    # package.json version -> config.xml
(cd service && $NPM_CI && npx rollup -c rollup.config.js)                       # DIAL service -> dist/service.js
(cd mods && $NPM_CI && npm test)                                                # userscript -> dist/userScript.js, then all tests
(cd standalone/service && $NPM_CI && node --test test/*.test.js && npm run build)  # its tests, then service -> standalone/service/dist/ (+ userscript, lang)
mkdir -p out/app/service/dist/lang
cp standalone/index.html standalone/icon.png standalone/icon_16b9.png out/app/
cp standalone/service/dist/index.js standalone/service/dist/userScript.js out/app/service/dist/
cp standalone/service/dist/lang/*.json out/app/service/dist/lang/
# The Old Tizen package: without the Cobalt metadata, as the fork's TizenTubeOld.wgt.
cp standalone/config.xml standalone/config.xml.keep
(cd standalone/service && node build-service.js remove-cobalt-flags)
cp standalone/config.xml out/app/config.xml
mv standalone/config.xml.keep standalone/config.xml
rm -f standalone/config.xml.bak
VERSION=$(node -p "require('./package.json').version")
grep -q "version=\"$VERSION\"" out/app/config.xml || { echo "config.xml is not version $VERSION" >&2; exit 1; }
grep -q 'nativeID' out/app/config.xml && { echo "Cobalt flags still in config.xml" >&2; exit 1; }
(cd out/app && zip -q -r -X "$ROOT/out/TizenTubeOld-$VERSION-unsigned.wgt" .)
echo "TizenTube $VERSION built: out/app, out/TizenTubeOld-$VERSION-unsigned.wgt"
