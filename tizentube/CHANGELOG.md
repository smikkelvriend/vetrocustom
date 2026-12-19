# Changelog

## 2.4.1 - 2026-12-18

### Fixed
- The TizenBrew service and the standalone `.wgt` service hung on the loading screen on a TV, because the 2.4.0 build used Express 5 and a newer `chrome-remote-interface`, which the old Node of a TV cannot run. Both are back on the versions from 2.3.0.
- The `.wgt` grew by about 2 MB because of oversized app icons. They are compressed and scaled to 512 px and 960x540 px (about 90 KB in total instead of 2.2 MB), and the standalone service bundle is minified and stripped of unused library code (3.8 MB to 1.7 MB).
- The userscript is 309 KB instead of 426 KB: the JavaScript parser (acorn) that only looked for `this.x = ...` assignments in the player code is replaced by a small scanner. The tests compare it with the parser.
- The `.wgt` packages no longer include the service's source files, tests, lockfile or `.bak` files.
- Dependabot runs monthly, groups updates, and no longer proposes Express 5, `uuid` 12 or newer, or `chrome-remote-interface` 0.26 or newer, which do not run on a TV.

## 2.4.0 - 2026-12-18

### Added
- Interface languages: 47 languages besides English, downloaded once and cached on the TV, with a **Language** menu and a **Re-cache translations** button. A copy is refreshed after an update or when the English text changes.
- **About tube** screen with the version, license and credit to the original project.
- Update checks on every build: Android/Cobalt shows the new version, APK size and release notes with Update now, Remind me later and Skip this version; Samsung and other builds compare with the repository and explain how to get the new version. **Updates → Check for updates** is available everywhere, and the startup check can be switched off.
- The welcome toast and the settings header show the version.
- New logo and app icons.
- GitHub Sponsors (`whoisjayd`), `NOTICE` and `GRATITUDE.md`.
- CI: Node 22.23.5 builds, a bundle size budget, CodeQL, Dependabot, cached release tooling, and a jsDelivr cache purge after `dist/` is published.

### Changed
- The settings menu is regrouped by topic (Video quality, Playback and player, Captions, Home feeds and sidebar, Appearance, Privacy and access, This TV) in place of three catch-all menus.
- The settings backup screen no longer overlaps: long codes are broken into short lines, and the QR code is sized to the screen or left out when the data is too big.
- Documentation rewritten and split into install, settings, translations, development and releasing guides.
- Updater and welcome texts say tube instead of TizenTube Cobalt.
- Labels: "Shrinked Thumbnails" is now "Shrink Thumbnails", "Disable Enlarged Thumbnails" is "Do Not Enlarge Thumbnails on Focus", "Show TT Welcome Message" is "Show Welcome Message".

### Removed
- The original author's sponsor, Discord, Telegram and website links from the app. The original project is still linked and credited.

### Fixed
- The update check ran on every launch and showed an error toast when the TV was offline. It now runs at most every 12 hours and only reports failures you asked for.
- Toast thumbnails passed to YouTube in the wrong shape.
- A restore code with spaces or line breaks (as shown on the backup screen) is accepted.
