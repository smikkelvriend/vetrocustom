# TizenTube in vetrocustom

This folder is [whoisjayd/TizenTube](https://github.com/whoisjayd/TizenTube) ("tube", the maintained fork of
[reisxd/TizenTube](https://github.com/reisxd/TizenTube)) at commit `a1d9220` (2.4.1), GPL-3.0, with the changes below.
The version is in `package.json`. Since 2.6.0 it replaces the 2.5.0 build in this folder, which was reisxd/TizenTube `f99945a` with the same two fixes.

Left out of the copy: `.github/` (except `FUNDING.yml`, which the fork's brand test reads), the built `dist/` (built by
`build.sh`) and `signing/` (the fork's Android and Tizen signing keys; Apps2Samsung signs the package for the TV).

## Changes

1. **Player bar icons that sometimes all disappeared** (moving right from Play towards Comments) — `mods/ui/customUI.js`.
   The fork, like the original, changed YouTube's own button lists in place and made new button objects on every render.
   Now the lists are changed on a copy, the added buttons (picture-in-picture, speed, block channel, previous/next) are
   made once and reused, the component is parsed once, and any error keeps YouTube's own list.
   Test: `mods/tests/playerBar.test.mjs` (fails on the fork's original file).
2. **Endless loading and an error right after the TV comes on** — `standalone/index.html`, `standalone/service/`.
   - The start page says what it waits for, retries the service launch and the service, waits for the network
     (`/tizentube/ready`) before it opens YouTube, and never reloads itself in a loop. Its requests get a unique address,
     as the browser queues identical ones.
   - The service retries YouTube while the network comes up and shows a page that tries again instead of
     "Proxy Connection Broken"; the TV-API check gives up after about 15 s instead of never (`utils/injector.js`);
     `utils/httpFetch.js` takes a timeout.
   - If the start page finds a service still running the files from before an update (`serviceVersion` missing from
     `/tizentube/getState`), it says to restart the TV once and opens YouTube with it.
3. **Everything ships with the app** instead of being loaded from whoisjayd's GitHub at every start: the userscript
   (`/tizentube/userScript.js`, `utils/userScriptSource.js`) and the translations (`/tizentube/lang/<code>.json`, with this
   repository's `tizentube/lang/` on GitHub as the fallback in `mods/translations/i18n.js`). `build-service.js` copies both
   into `standalone/service/dist/`.
4. **No end time or like/dislike counts in the player** (owner: "moet dit weg. Niet eens een optie maken"). The fork's
   overlay ("Ends at …", "… likes, … dislikes", from returnyoutubedislikeapi.com) is removed from
   `mods/features/playbackExtras.js`, and its two settings (`showVideoEndTime`, `showDislikes`) from `config.js`,
   `ui/settings.js` and `ui/settingsLayout.js`; only the sleep timer is left there. `playbackExtras.test.js` checks it stays
   gone. The unused strings stay in the translations so the language files still match.
5. **New design, on by default** (owner's request). A switch at the top of the settings ("New design") brings back the
   original. Home becomes one grid of recommended videos with a featured area and preview, the guide is shorter, and every
   SponsorBlock segment is drawn on the progress bar. Since 2.7.1 the featured area, tiles, player and comments follow the
   chosen mockups. Since 2.8.0 there are six designs to choose from, with a preview in the settings; since 2.9.0 also an accent colour, Night in the evening and chapters (`mods/ui/designs.js`, `mods/features/newDesign.js`, `mods/ui/newDesignStyle.js`). All decisions and their reasons are in `DESIGN.md`.
6. **Updates come through Vetro**: the fork's version check (`enableVersionCheck`) is off by default and, when turned on, reads
   this repository (`mods/utils/staleBuild.js`). The app is named TizenTube (`standalone/config.xml`) and keeps TizenTube's icons (`standalone/icon*.png`, from reisxd's 2.1.1 package); its start page credits tube.
7. **Requests of YouTube's page go to TizenTube's own service** (port 8100, `mods/features/standaloneUserscript.js`). They went to
   8099, which is Vetro's port, so linking a phone never worked. `/dial/` goes on to the DIAL service on 8095
   (`standalone/service/utils/target.js`), which tells phones on the network which screen this is.

## Build

`sh build.sh` (Node 22, zip): builds the DIAL service, the userscript (and runs the fork's whole test suite with
`playerBar.test.mjs`) and the standalone service, then writes `out/app/` and `out/TizenTubeOld-<version>-unsigned.wgt`.
The version is `package.json`'s (`scripts/sync-version.js` copies it into `config.xml`).

## What a Vetro update may replace

`index.html`, `icon.png`, `icon_16b9.png`, `service/dist/index.js`, `service/dist/userScript.js` and
`service/dist/lang/<code>.json` — never `config.xml` (see `app/service/app-update.js`, spec `tizentube`).
After an update the TV has to be restarted once: TizenTube's background service keeps running its old files until then.
