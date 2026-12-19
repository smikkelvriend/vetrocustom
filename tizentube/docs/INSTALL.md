# Install

How to put tube on a TV. Samsung TVs use a TizenBrew module or a `.wgt` package. Android TV, Google TV, Fire TV and other smart TVs use an APK. All of them run the same userscript.

Releases: https://github.com/whoisjayd/TizenTube/releases

## Which file do I need?

| Your TV | Easiest | Older or smaller alternatives (still published) |
| --- | --- | --- |
| Android TV, Google TV, Fire TV, other smart TVs | `cobalt-universal.apk` (one file for 32-bit and 64-bit) | `cobalt-arm64.apk` (64-bit), `cobalt-arm.apk` (32-bit) |
| Samsung 2021 or newer (Tizen 6+) | `TizenTubeCobalt.wgt` | `TizenTubeCobaltTizenTubeProxyAddress.wgt`, or the TizenBrew module |
| Samsung 2017 to 2020 (Tizen 3 to 5.5) | `TizenTubeOld.wgt` | the TizenBrew module |
| Any Samsung, no signing tools | TizenBrew module `whoisjayd/TizenTube` | none |

Why Samsung still has two `.wgt` files: the TV reads the package settings once, when the app is installed. A newer TV needs the native Cobalt settings, and an older TV refuses a package that has them. One file cannot carry both, so the old and the new package stay apart. The Android universal APK does not have this problem, because Android picks the matching native library by itself when the APK is installed.

If the combined `cobalt-universal.apk` gives you trouble (it will not install, storage is full, or it crashes), use the single-purpose APK for your TV instead. They are the same player and the same userscript.

## Samsung TV with TizenBrew

Works on Tizen 3 (2017) and later.

1. Install [TizenBrew](https://github.com/reisxd/TizenBrew).
2. Add a GitHub module: `whoisjayd/TizenTube`.
3. Launch it.

TizenBrew loads the module through the jsDelivr CDN, which can serve an old copy for up to 12 hours. If the TV shows the new version number but the old features, remove the module and add it again as `whoisjayd/TizenTube@v2.4.0`, using the version you want. A pinned version is fetched fresh. tube also shows a notice at startup when a newer version has been published than the one running.

TizenBrew reads `dist/userScript.js` and `dist/service.js` from this repository. You do not need a `.wgt` for this path.

## Samsung TV as a standalone app

Use [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases) on a computer or Android phone.

1. On the TV, open **Apps** or **App Settings** and enter `12345`.
2. Turn **Developer mode** on. Set **Host PC IP** to the computer or phone that will install the app. On a right-to-left language, enter the IP backwards (`192.168.1.5` becomes `5.1.168.192`).
3. Hold the power button until the TV shows the startup logo.
4. In Apps2Samsung, pick the TV (or type its IP).
5. Either add this repository as a source (**Settings → Installing → Your sources**, paste `https://github.com/whoisjayd/TizenTube`) and install tube from the list, or download the package that matches the TV from this repo's Releases:
   - `TizenTubeCobalt.wgt` — Tizen 6 (2021) and later.
   - `TizenTubeCobaltTizenTubeProxyAddress.wgt` — same TVs, when `127.0.0.2` does not resolve. Your DNS must point the name `tizentube` at the TV's static IP.
   - `TizenTubeOld.wgt` — Tizen 3, 4, 5 and 5.5.
6. In Apps2Samsung settings, enable **Force Samsung Certificate** and **Partner** signing.
7. Choose **Custom WGT File**, select the file, and install.
8. On Tizen 5.5 and older, set Host PC IP to `127.0.0.1` after install and reboot. Playback fails if the debugger stays pointed at another machine.

The app injects `dist/userScript.js` from this repository. It does not download the upstream npm package.

### Standalone app will not start

"A network error has occurred" means the TV never reached the local proxy:

- Partner signing and Force Samsung Certificate were off during install.
- The TV cannot use `http://127.0.0.2:8101`. Install the `tizentube:8101` package and make DNS resolve `tizentube` to the TV.
- The TV is older than Tizen 6. Use `TizenTubeOld.wgt`.
- The TV is offline, or it was just powered on. Wait a few seconds and open the app again.

## Android TV, Google TV, Fire TV and other smart TVs

Download the APK from this repo's Releases and sideload it.

- `cobalt-universal.apk` runs on both 32-bit and 64-bit devices, so you do not have to know which you have. It is about 205 MB, so pick a single-ABI APK below on a TV with little free storage. The release workflow builds it by putting the 32-bit and 64-bit native libraries of the two APKs into one package (`scripts/merge-abis.js`). The merge refuses to continue if anything other than the native libraries and the build checksum of one dex file differs. The result is signed with the same key as the other APKs, so it updates them and they update it. It has been checked as an archive and signature but has not been installed on a physical TV.
- `cobalt-arm64.apk` for 64-bit devices. This is the one for almost every Android TV, Google TV and Fire TV from the last several years.
- `cobalt-arm.apk` for 32-bit devices.

The player package is `io.gh.reisxd.tizentube.cobalt` and it reports version 2.3.0, the same version as the Samsung app. It loads the userscript from this repository, not from the upstream npm package. The signature is this fork's, so uninstall an official TizenTube Cobalt install before installing this one. The name on the Android home screen stays TizenTube.

The in-app updater reads this repository's latest release and installs the `cobalt-arm64.apk` or `cobalt-arm.apk` that matches the TV when the release tag is newer than 2.2.0. That works over a universal install too, because all of the APKs share one signature.

`TizenTube-module.zip` in the same release is the TizenBrew package (`package.json`, `dist/userScript.js`, `dist/service.js`) if you install from a file instead of GitHub.

## Updating

tube checks for a new version in the background about 3 to 9 seconds after it starts, at most once every 12 hours. **Updates → Check for updates** in the settings checks right away.

- **Android TV, Google TV, Fire TV and other Cobalt builds** read this repository's latest GitHub release. A pop-up shows the new version, the download size and the release notes, with three choices: **Update now** (downloads the APK that matches the TV and opens the installer), **Remind me later** (asks again in 24 hours) and **Skip this version** (stays quiet about that version; a newer one is still announced). A manual check ignores a skipped version. The APK is signed with the same key as every release, so it installs over the old one and keeps your settings.
- **Samsung through TizenBrew, the standalone app, and other browsers** cannot install anything themselves. tube compares its version with the one in the repository and, when the repository is ahead, shows a notice. The TV is usually behind because TizenBrew's CDN keeps a saved copy for up to 12 hours: close tube and open it again, or add the module as `whoisjayd/TizenTube@v<version>` to get the new one immediately.

tube does not download and run newer script code by itself. Changing what runs on your TV is left to an install you chose, not to a background download.

The startup check can be switched off under **Updates**. Nothing is sent except the request for the public release information on GitHub.

## Back up and restore settings

Settings live in the TV's local storage, so a factory reset, reinstall or new TV starts from the defaults.

**Back up.** Open the tube settings, then **This TV → Back Up Settings**. The screen shows a QR code and the same text as a code starting with `tt1.`. Scan it with a phone or copy the text and keep it somewhere safe. The code holds only the settings you changed. It leaves out per-device state such as update reminders and caption key backups, and never the PIN. If the settings are too big for one QR code, the screen shows the text code alone.

**Restore from the TV.** Open Search and submit one of these:

- `tt1.<code>` to restore from the code itself. Long codes are tedious to type, so use the next form for big backups.
- `ttrestore <link>` where the link points to a plain-text file holding the code, for example the raw link of a GitHub gist. The host must allow cross-origin requests. Keep the link short; a URL shortener works.

A toast says how many settings were applied, or that the code could not be read. The search itself still runs and shows ordinary results, which you can ignore. Only these exact forms trigger a restore; any other search is untouched.

**Restore from a launch parameter.** Launch tube with the launch parameter `ttSettings=<code>`. The parameter is read once at startup, applied, and removed from the address. Anything that is not a known setting of the right type is ignored, so a damaged or foreign code cannot break the app. Restart tube after restoring so every feature picks up the new values.

Where the parameter is forwarded:

- Standalone app (`TizenTube*.wgt`): the launch arguments are appended to the YouTube TV address, so the parameter arrives. This is the supported path.
- TizenBrew module: TizenBrew opens the module's fixed `websiteURL` and, as far as is known, does not append launch arguments, so a launch-parameter restore may not work there. Use the search-box restore instead.
- Android and other Cobalt builds: the DIAL launch payload is normally appended to the page address, but this has not been tested on a device.

Very large backups (many blocked channels) can exceed what a launch URL accepts. If a restore does nothing, check that the whole code was passed.

On the first start of a fresh install, tube picks defaults that suit the TV (previews stay off on a TV with little memory, for example). Existing installs keep their settings. What each setting does is in [SETTINGS.md](./SETTINGS.md).
