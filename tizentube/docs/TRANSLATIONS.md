# Translations

tube's own screens, menus and messages (not YouTube's) are available in 47 languages besides English. English is part of the script. Every other language is a separate file that the TV downloads the first time it is needed, so the script stays small and starts fast.

## For users

Open **Language** in the tube settings.

- **Automatic** follows the TV's language and uses English when tube has no file for it.
- A language you pick is downloaded once (about 8 KB) and kept on the TV. If the download fails, tube shows English and tries again next start.
- **Re-cache translations** throws the saved copy away and downloads it again. Use it if a language looks half-translated.
- The saved copy is replaced by itself after an update of tube, or when the English text changed since the copy was made.
- Strings missing from a language show in English, so a gap is never a blank.

YouTube's own pages, titles and subtitles follow your YouTube account, not this setting.

## How it works

```
lang/<code>.json (written by hand) ──► jsDelivr / GitHub raw ──► TV (localStorage)
```

1. `mods/translations/en.js` holds all English text. `t('dotted.key', { name })` looks a string up in `mods/translations/t.js`: the loaded language first, then English.
2. `mods/translations/languages.js` lists the languages (code and native name).
3. Each language is one file, `lang/<code>.json`, nested like `en.js`. Its easy-to-edit source is `lang/src/<code>.txt`: one `key|translated text` line per string, in the order of `en.js`. Edit the `.txt`, run `node scripts/lang-src.mjs`, then `node scripts/lang.mjs`. (`node scripts/lang-src.mjs --export` goes the other way if you edited a JSON file.) CI fails if the two disagree. People write them; nothing is translated automatically. `node scripts/lang.mjs` checks every file against English and stamps it:
   - `__enHash` in each file, a hash of the English text the file was checked against;
   - `lang/manifest.json`, the app version, the English hash and the languages present.
4. On the TV, `mods/translations/i18n.js` fetches `lang/<code>.json` from jsDelivr, falling back to raw.githubusercontent.com, with an 8 second timeout per source. It checks that every placeholder survived and ignores keys English does not have.
5. The copy is saved in `localStorage` under `tube-i18n:<code>` with the app version and the English hash. A copy is trusted only while both still match. At most three languages are kept; if storage is full the others are dropped.
6. At startup a fresh copy is applied synchronously, before the first screen is built. A stale copy is applied right away and replaced when the download finishes. A missing copy shows English until the download lands.

## Writing or fixing a translation

Edit `lang/<code>.json` and keep the same nesting as `en.js`:

```json
{ "common": { "back": "Retour" } }
```

Rules:

- Keep every `{{placeholder}}` exactly as in English. Word order around it is yours to change.
- Leave product names as they are: tube, TizenTube, TizenBrew, SponsorBlock, DeArrow, YouTube, GitHub, Cobalt, ttrestore, and any URL.
- A key you leave out shows in English, so a language can be added in parts.
- Plural keys end in `_one` and `_other` and are chosen by `count`; there is no `Intl.PluralRules` on the oldest TVs, so only those two forms exist. Use `_other` for any form your language needs beyond singular.

Then run:

```sh
node scripts/lang-src.mjs      # builds lang/<code>.json from the plain-text lang/src/<code>.txt
node scripts/lang.mjs           # checks every file, writes __enHash and lang/manifest.json
node scripts/lang.mjs --check   # only checks; this is what CI runs
```

It fails on a key English does not have and on a string that lost or invented a placeholder. It reports, but does not fail on, missing keys.

To add a language, add its code and native name to `languages.js` and create `lang/<code>.json`.

## Adding text

Add the English string to `en.js` and use `t()` in the code. A test fails if code uses a key that `en.js` lacks. After an English change, copies on TVs are refreshed once `lang/*.json` carries the new `__enHash`: run `node scripts/lang.mjs`, and translate the new keys when you can. Until then they show in English.

## Tests

`mods/tests/i18n.test.js` covers the loader, cache and staleness rules; `langFiles.test.js` covers the checker and every published file; `i18nPerf.test.js` keeps startup from waiting on the network.
