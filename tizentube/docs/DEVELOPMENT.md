# Development

## Layout

| Path | What it is |
| --- | --- |
| `mods/` | The userscript. Builds `dist/userScript.js`. |
| `mods/features/` | One file per feature (ad blocking, SponsorBlock, PIN lock, caption rules, and so on). |
| `mods/ui/` | Settings and the YouTube TV renderers used to draw them. `settings.js` builds every setting, `settingsLayout.js` says which menu each belongs to, `settingsOrder.js` orders the top level. |
| `mods/utils/` | Logic with no page access, so it can be tested alone. |
| `mods/translations/` | `en.js` (all text), `t.js` (lookup), `i18n.js` (download and cache), `languages.js` (the list). |
| `mods/tests/` | The test suite. |
| `service/` | Builds `dist/service.js`, the DIAL launcher. It starts the GitHub module `whoisjayd/TizenTube`. |
| `standalone/` | The Samsung widget. Its proxy and debugger inject the userscript from this repository. |
| `scripts/` | Packaging for Android (`patch-cobalt-apk.js`, `merge-abis.js`, `lib/zip.js`), `sync-version.js`, `check-size.mjs`, and `lang.mjs`, the language file checker (`lib/langFiles.mjs`). |
| `lang/` | Hand-written translations. See [TRANSLATIONS.md](./TRANSLATIONS.md). |
| `dist/` | Committed build output. TizenBrew loads it from the repository and releases attach the same files. |
| `signing/` | This fork's signing keys for the APKs and `.wgt` files. |

## Build and test

```sh
cd mods && npm ci && npm test
cd ../service && npm ci && npx rollup -c rollup.config.js
node scripts/check-size.mjs
```

`npm test` rebuilds `dist/userScript.js` and runs everything in `mods/tests`. The target is Chrome 47 (Tizen 3), so the bundle goes through Babel and core-js; a test fails on syntax newer than ES2015 and on a stripped-down old engine. `__TUBE_VERSION__` is filled in from `package.json` at build time.

## Testing

The Node tests run the userscript against fake pages and cover, among other things: settings backup and restore, the PIN lock, caption rules, hiding watched videos, the APK merge, the settings layout, translations, and that every `t('...')` key exists.

Fake pages cannot show engine problems, so before a release also check the built `dist/userScript.js` in real browsers:

- Chrome 47 (Tizen 3) and Chrome 69 (Tizen 5) from the Chromium snapshot archive, driven over the DevTools protocol: load the bundle, restore settings from a launch parameter and a typed restore, parse an ad payload, unlock a PIN with real key events. Chrome 56 and 57 crash at start on a current Linux kernel, so Tizen 4 is covered by the Chrome 47 target and the Chrome 69 run.
- A current Chromium for newer TVs.
- The Samsung steps: `cd standalone/service && npm install && npm run build`, then `node build-service.js set-cobalt-proxy` and `node build-service.js remove-cobalt-flags` against a copy of `standalone/config.xml`, and check each result is well-formed. Packing the `.wgt` needs `tizenjs`, which the release workflow installs from GitHub.
- Not covered anywhere: a physical TV, a physical Android device, remote key codes on each brand.

## Bundle size

About 412 KB, 133 KB gzipped. `scripts/check-size.mjs` fails CI above 440 KB or 140 KB. The largest parts are `acorn` (about 110 KB, used once to find property names in YouTube's player class), the core-js polyfills for Chrome 47 (about 45 KB after dropping the ones our code does not use; see `exclude` in `mods/rollup.config.js`), then our own code. Languages are downloaded on demand and cost nothing in the bundle. Startup is roughly 27 ms in desktop Chromium with about 1 MB of heap. There is no `fetch` polyfill because Chrome 47 has it.

## Settings

Each setting is defined once in `mods/ui/settings.js` as an object with a `name`, an `icon` and a `value` (the config key it toggles) or a `menuId`. `settingsLayout.js` lists, per menu, which keys it shows and in what order. Moving a setting between menus is a one-line change there. A setting the layout does not list is appended to the last menu and a test fails until you place it. Config defaults live in `mods/config.js`.

## Conventions

- Four spaces, LF line endings, no trailing whitespace (`.editorconfig`).
- Logic that does not need the page goes in `mods/utils/` with a test. Features in `mods/features/` stay thin.
- Anything shown to the user goes through `t()`.
- Keep the bundle compatible with Chrome 47: no `Intl.PluralRules`, no `Intl.DisplayNames`, no newer built-ins unless the polyfill is already there.
- Do not remove or rewrite the credit to the original author in `NOTICE`, the About screen or `LICENSE`.
