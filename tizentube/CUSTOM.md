# TizenTube (fixed TizenTubeOld) in this repository

The owner's TV runs **TizenTubeOld** (package `xvvl3S1TT1`, from [reisxd/TizenTube](https://github.com/reisxd/TizenTube),
GPL-3.0, see `LICENSE`), installed with Apps2Samsung. This folder is that source (commit `f99945a`, widget 2.1.1) with fixes,
published as version **2.5.0**. Vetro updates it from this repository (*System & maintenance → Updates and backup → TizenTube*),
like Arn0 Launcher: a bundle signed with this fork's update key, applied by swapping the app's files with the root agent.

## Fixes

- **Player bar icons disappeared** when moving from Play to the right (towards comments), sometimes. `mods/ui/customUI.js`
  parsed YouTube's component on every render, created new button objects on every render (the focused one was swapped and
  the focus lost), changed YouTube's own arrays in place and threw on any missing name, which left the bar empty. Now:
  parsed once, stable buttons, copies only, and YouTube's own result on any error. Test: `node mods/ui/customUI.test.mjs`.
- **Endless loading and an error right after the TV is switched on.** The start page reloaded in a tight loop when the
  service was not up, waited forever for the TV's own API (port 8001, retried without a pause), showed an alert when the
  service could not start yet, and the proxy answered "Proxy Connection Broken" when the network was not up. Now: retries with
  a pause and status text, waits up to 60 s for YouTube to be reachable, the proxy retries and shows a page that retries itself.
- **The userscript ships in the package** (`service/dist/userScript.js`, served at `/tizentube/userScript.js`) instead of being
  loaded from jsDelivr at every start. So these fixes are what runs, and no CDN is needed at startup. Upstream's later
  userscript changes come only with an update from this repository.

## Build

`./build.sh` (Node 20+, zip): `out/app/` and `out/TizenTubeOld-<version>-unsigned.wgt`. The release workflow runs it, signs
`out/app` with `node rooting/release.cjs tizentube tizentube/out/app <folder>` and attaches the `.wgt` to the release.

What an update may replace: `index.html`, `icon.png`, `icon_16b9.png`, `service/dist/index.js`, `service/dist/userScript.js`
(`app/service/app-update.js`, spec `tizentube`). Never `config.xml`. After a swap Vetro closes TizenTube and its service.
