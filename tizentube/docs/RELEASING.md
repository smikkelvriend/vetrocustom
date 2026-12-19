# Releasing and CI

## Version

`package.json` `"version"` is the version for Samsung and Android. Change it, then:

```sh
node scripts/sync-version.js
```

Use one digit per part (`2.3.0`, then `2.3.1`, up to `9.9.9`). The Android manifest stores the old Cobalt version in a fixed-width field, and the release refuses any other shape. The tag is `v` plus the version (`v2.3.0`). Android's integer version is derived from it (`2.3.0` is `20300`).

## Release

Push a tag `v*.*.*` that matches `package.json`. `.github/workflows/build-release.yaml` checks the match, copies the version onto the Samsung widget, tests the userscript, rebuilds both bundles and attaches:

- `cobalt-universal.apk`, `cobalt-arm64.apk`, `cobalt-arm.apk`. The universal one is `scripts/merge-abis.js` applied to the two patched APKs, then signed. Keep publishing the single-ABI files; they are the fallback for TVs that cannot take a 205 MB APK. The workflow downloads Cobalt `v2.0.3`, rewrites the userscript URL and stamps the version. Signing uses `signing/tube.keystore` (alias `tube`, password `tubeapk`).
- `TizenTube-userScript.js` and `TizenTube-module.zip` for TizenBrew.
- `TizenTubeCobalt.wgt`, `TizenTubeCobaltTizenTubeProxyAddress.wgt`, `TizenTubeOld.wgt`, signed with `signing/tizen-author.p12` (password `tubewgt`), this fork's author certificate. Set `TIZEN_AUTHOR_KEY` (base64 `.p12`) and `TIZEN_AUTHOR_KEY_PW` only to sign with a different key.

The signer tool and the source APKs are cached between runs. A release still publishes the userscript and the APKs if the widget step fails.

## Workflows

| Workflow | Runs on | Does |
| --- | --- | --- |
| `ci.yaml` | push to `main`, pull requests | Builds and tests on Node 22.23.5, checks that `dist` carries the package version, enforces the size budget, builds the DIAL service, validates the workflow files, and checks the language files. On `main` it also commits a rebuilt `dist/` and purges the jsDelivr cache. |
| `build-release.yaml` | version tags | Builds and attaches the release files above. |
| `codeql.yaml` | push, pull requests, weekly | Code scanning. |
| `upstream-sync.yaml` | Mondays | Opens a pull request when the original TizenTube moves. |
| `dependabot.yml` | monthly | Grouped minor and patch updates for Actions and the three npm projects. Every version is pinned exactly. Express, uuid and chrome-remote-interface are held back because newer lines do not run on the Node of a TV; move them by hand and test on a TV. |

## Why TizenBrew can show old features

TizenBrew loads the module through the jsDelivr CDN. jsDelivr caches a branch (`@main`) for up to 12 hours, and it caches `package.json` and `dist/` separately, so a TV can see the new version number with the old script. Two things reduce this: the CI purges the cache for `package.json`, `dist/*` and `lang/*` after publishing `dist/`, and tube shows a notice at startup when the published version is newer than the one running. A TV can also skip the cache by adding the module as `whoisjayd/TizenTube@v<version>`.

## Upstream

`upstream-sync.yaml` opens a PR from `upstream-sync` when `reisxd/TizenTube` main moves. By hand:

```sh
git remote add upstream https://github.com/reisxd/TizenTube.git
git fetch upstream
git checkout -b upstream-sync main
git merge upstream/main
cd mods && npm test
cd ../service && npx rollup -c rollup.config.js
```

Rebuild `dist/` after a merge. Keep both sides of `mods/tests/startup.test.js` when it conflicts.

## Dependencies

Everything is pinned to an exact version: `package.json` files carry no `^` or `~` (`.npmrc` sets `save-exact`), workflows use full action tags (for example `actions/checkout@v7.0.1`), Node is `22.23.5` (`.nvmrc`, `engines`, CI), the runner is `ubuntu-24.04`, and the global tools in the release job are `@vercel/ncc@0.45.1` and `tizen.js` at a commit. Dependabot proposes each bump as a pull request; merge it only when CI is green.

Babel 8 and Rollup 5 are in use. `@rollup/plugin-babel` does not support them, so `mods/rollup.config.js` runs two small Babel passes of its own: one over our modules (polyfills from `babel-plugin-polyfill-corejs3`, helpers from `@babel/runtime`) and one over the finished bundle. The DIAL service lowers its bundle the same way. In `standalone/service`, `node-fetch` was replaced by `utils/httpFetch.js` because its current releases are ESM-only and the TV's Node cannot load them. Express 5 and the other major bumps are covered by tests and a smoke run, but not yet by a run on a TV: check Chrome 47 and 69 and a real TV before releasing.

## Sponsors and credit

`.github/FUNDING.yml` points GitHub Sponsors at `whoisjayd`. `NOTICE`, `GRATITUDE.md` and the About screen credit TizenTube by Reis Can, and `LICENSE` stays GPL-3.0. Keep all of them when changing the branding.
