<p align="center">
    <img width="480" src=".github/assets/logo.svg" alt="tube">
</p>

tube is a YouTube mod for Samsung Tizen TVs, Android TV, Google TV and Fire TV. It blocks ads, skips sponsor segments and adds playback, feed and appearance options. It is a maintained fork of [TizenTube](https://github.com/reisxd/TizenTube) by Reis Can (reisxd) and keeps its GPL-3.0 license and copyright notices ([NOTICE](./NOTICE), [GRATITUDE.md](./GRATITUDE.md)).

One userscript runs on every supported TV. The GitHub module id is `whoisjayd/TizenTube` and the app on the TV is called **tube**.

## Install

| TV | Install | From |
| --- | --- | --- |
| Any Samsung | TizenBrew module `whoisjayd/TizenTube` | this repository |
| Samsung 2021 and later (Tizen 6+) | `TizenTubeCobalt.wgt` | [Releases](https://github.com/whoisjayd/TizenTube/releases) |
| Samsung 2017 to 2020 (Tizen 3 to 5.5) | `TizenTubeOld.wgt` | [Releases](https://github.com/whoisjayd/TizenTube/releases) |
| Android TV, Google TV, Fire TV | `cobalt-universal.apk` | [Releases](https://github.com/whoisjayd/TizenTube/releases) |

If the universal APK is too large for the TV, use `cobalt-arm64.apk` (64-bit) or `cobalt-arm.apk` (32-bit). Step-by-step instructions, the Samsung developer-mode setup and fixes for common errors are in [docs/INSTALL.md](./docs/INSTALL.md). Coming from the original app or an older tube: [MIGRATION.md](./MIGRATION.md).

TizenBrew can serve an old copy for up to 12 hours. If the TV does not show new features after an update, add the module pinned to a version, for example `whoisjayd/TizenTube@v2.4.1`, which skips the cache.

## Features

- **Blocking and skipping:** ads in the player and the home feed, SponsorBlock segments, DeArrow titles and thumbnails.
- **Playback:** resolution, codec and 60 FPS preferences, automatic frame rate on supported TVs, per-channel speed, resume where you left off, sleep timer, picture-in-picture.
- **Feeds:** hide Shorts, live streams, short videos and watched videos; block channels and words; sort and trim the sidebar; choose the page the app opens on.
- **Captions:** pick languages in order, with rules for translation and music channels.
- **Appearance:** true-black background, progress-bar color, clock, screen dimming and burn-in care for OLED TVs.
- **PIN lock** at startup (optional).
- **Settings backup:** a QR code or short text code that restores every setting on another TV.
- **Languages:** English plus 47 others, downloaded once and cached on the TV.

Every option is listed in [docs/SETTINGS.md](./docs/SETTINGS.md).

## Testing

The Node test suite is in `mods/tests` (`cd mods && npm test`). It also checks the Chrome 47 syntax limit and the bundle size. The script has been run in real Chrome 47, Chrome 69 and current Chromium. It has not been tested on a physical TV or on Chrome 56 (Tizen 4).

## Documentation

- [docs/INSTALL.md](./docs/INSTALL.md): installing, updating, backup and restore
- [docs/SETTINGS.md](./docs/SETTINGS.md): every setting, by menu
- [docs/TRANSLATIONS.md](./docs/TRANSLATIONS.md): how languages are built and cached
- [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md): code layout, building, testing
- [docs/RELEASING.md](./docs/RELEASING.md): versions, releases, CI, upstream syncing
- [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md)

## Support

tube is free and has no ads. Maintenance is funded by [GitHub Sponsors](https://github.com/sponsors/whoisjayd). Starring the repository and reporting problems help too.

## License

GPL-3.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
