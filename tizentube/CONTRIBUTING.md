# Contributing

Bug reports, fixes and translations are welcome.

## Reporting a problem

Open an [issue](https://github.com/whoisjayd/TizenTube/issues) with:

- the TV (brand, model year, or Android device) and how tube is installed (TizenBrew, `.wgt`, APK);
- the tube version, shown under **About tube** in the settings;
- what you did, what you expected and what happened.

## Changing code

1. Fork the repository and make a branch.
2. `cd mods && npm ci && npm test`. The suite must pass, and `node scripts/check-size.mjs` must too.
3. Add or update a test for what you changed. Logic that does not need the page belongs in `mods/utils/` so it can be tested alone.
4. Keep the bundle compatible with Chrome 47 (Tizen 3).
5. Open a pull request that says what changed and why.

Layout, conventions and release steps are in [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md) and [docs/RELEASING.md](./docs/RELEASING.md).

## Fixing a translation

Edit the line in `lang/src/<code>.txt` (`key|text`), then run `node scripts/lang-src.mjs` to rebuild `lang/<code>.json` and `node scripts/lang.mjs` to check and stamp it. See [docs/TRANSLATIONS.md](./docs/TRANSLATIONS.md).

## License

By contributing you agree that your work is released under the GPL-3.0, like the rest of the project.
