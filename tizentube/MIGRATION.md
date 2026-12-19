# Moving to tube

tube is a maintained fork of the original [TizenTube](https://github.com/reisxd/TizenTube). Samsung and Android run the same version. The GitHub module id stays `whoisjayd/TizenTube`.

## Samsung TV with TizenBrew

1. Remove the old module (`reisxd/TizenTube` or an older `whoisjayd/TizenTube`).
2. Add `whoisjayd/TizenTube` again, or `whoisjayd/TizenTube@v2.3.0` (the version you want) if the TV keeps showing old features.
3. Restart TizenBrew and open it.

Saved settings stay on the TV. The module loads `dist/` from this repository.

## Samsung TV, installed app

Install the `.wgt` from [Releases](https://github.com/whoisjayd/TizenTube/releases) that matches the TV:

- `TizenTubeCobalt.wgt` for Tizen 6 and later
- `TizenTubeOld.wgt` for Tizen 3 through 5.5

The app id is unchanged and the version is newer than the original app's, but this fork is signed with its own certificate, not Reis Can's, so the TV will not update over the original app. Uninstall that app first. Setup is in [docs/INSTALL.md](./docs/INSTALL.md).

## Android TV, Google TV, Fire TV

Uninstall the original TizenTube Cobalt app first. This build is signed with a different key, so Android will not update over it.

Install from Releases:

- `cobalt-universal.apk` on any TV. It holds both the 32-bit and 64-bit builds and is much larger.
- `cobalt-arm64.apk` on a 64-bit TV.
- `cobalt-arm.apk` on a 32-bit TV.

The older single-purpose APKs and both Samsung packages stay on every release, so you can keep the method you already use. The player reports the same version as Samsung, and the home-screen name stays TizenTube. It loads this repository's userscript. Later releases update inside the app when the release tag is newer than the installed version.

## What changed for you

- **Languages.** tube's own menus and messages are available in 47 languages besides English again. Pick one under **Language** in the settings, or leave it on Automatic. See [docs/TRANSLATIONS.md](./docs/TRANSLATIONS.md).
- **Settings menu.** The long Miscellaneous, User Interface and Video Player menus are regrouped by topic: Video quality, Playback and player, Captions, Home feeds and sidebar, Appearance, Privacy and access, This TV. Settings keep their values; only their place moved. Where each one went is in [docs/SETTINGS.md](./docs/SETTINGS.md).
- **Backup.** The settings backup screen lives under **This TV** and fits any screen size. A large backup that does not fit in one QR code is shown as text.
- **Updates.** tube tells you at startup if a newer version has been published than the one the TV is running.
