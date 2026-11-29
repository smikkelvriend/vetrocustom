# Levering

Gepusht naar `claude/new-session-9kc512` op `smikkelvriend/vetrocustom` (op jouw "Go"). Er is geen PR.

| Deel | Repo | Lokale branch | Commit | Bestand hier |
|---|---|---|---|---|
| A – Open at power-on | Vetro (in deze checkout, `vetrocustom`) | `vetro-open-at-power-on` en `claude/new-session-9kc512` | `bef51c9` op `58970ce` | `deel-a-vetro-open-at-power-on.patch` |
| B – Apps hernoemen | Arn0 (`NelsonEU/arn0-tv`; niet bereikbaar vanuit deze sessie) | `arn0-rename-home-apps` | `423d384` op `b35c292` | `deel-b-arn0-rename-home-apps.patch`, `deel-b-arn0.bundle`, `arn0-launcher-rename.wgt` |
| C – Dashboard-indeling | Vetro (in deze checkout) | `claude/new-session-9kc512` | `d1cd21c`, een eigen commit na deel A | `deel-c-dashboard-indeling.patch`, `deel-c-voor-na.md`, `deel-c-inventaris-en-voorstel.md` |

- Testplan voor de tv: `tv-testplan.md`.
- Schermafbeeldingen: `screenshots/` (`b-*`: Arn0-preview; `c-before-*` en `c-after-*`: het dashboard voor en na deel C).
- Deel B in je eigen Arn0-clone: `git fetch <pad>/deel-b-arn0.bundle arn0-rename-home-apps` of `git am deel-b-arn0-rename-home-apps.patch`.
  De `.wgt` is gebouwd met een lege `config.local.js`. Heb je zelf een `config.local.js` (weer, devlog), bouw dan zelf met `npm run build`.
