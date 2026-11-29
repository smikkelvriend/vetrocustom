Vetro 0.7.3 met drie aanpassingen, en Arn0 Launcher 0.6.12 met eigen app-namen. Beide pakketten zijn **niet ondertekend**: installeer ze met Apps2Samsung als eigen `.wgt`, dan ondertekent Apps2Samsung ze voor jouw tv.

**Nog niet op een tv geprobeerd.** Alles is getest met de testsuites en in de browser-preview. Volg het testplan in `levering/tv-testplan.md`.

## Bestanden

| Bestand | Wat |
|---|---|
| `vetro-custom-0.7.3-unsigned.wgt` | Vetro, het volledige pakket met root-integratie, door de release-workflow gebouwd uit deze branch na de app-tests (commit in `service/build-info.js`) |
| `arn0-launcher-rename-0.6.12-unsigned.wgt` | Arn0 Launcher (origineel, `Arn0Lnchr0.Launcher`, commit `b35c292`) met de patch uit `levering/` voor Rename en Original name, gebouwd met `npm run build` |
| `SHA256SUMS` | Controlesommen |

## Wat er nieuw is

**Vetro: Open at power-on** (*Launcher & Home → Launcher*, standaard uit)
- Opent de custom launcher (Arn0) of de Vetro launcher één keer wanneer de tv aangaat: na een herstart (custom-modus) en na stand-by (beide modi).
- Alleen als Live TV op de tv-ingang of Samsung Home in beeld is.
- Niet over een app, niet over de screensaver, niet op een HDMI-ingang (HDMI-CEC), en niet op 2021-tv's.
- Er komt ook een waarschuwing als Arn0's eigen Home-helper actief is.

**Vetro: dashboard in negen groepen**, met *Find a setting* en omleidingen van oude adressen. Voor/na-overzicht in `levering/deel-c-voor-na.md`.

**Arn0: Rename en Original name** in *Settings → Apps on Home*, om bijvoorbeeld TizenTube "YouTube" te noemen.

## Installeren

1. **Vetro:** maak eerst een backup via *System & maintenance → Settings file → Save settings* (in de huidige 0.7.3: *Quick settings → General → Settings file*). Installeer `vetro-custom-0.7.3-unsigned.wgt` met Apps2Samsung over de bestaande Vetro heen, als eigen `.wgt`.
   - Je instellingen blijven bewaard.
   - Bevestig root als Apps2Samsung erom vraagt.
   - Herstart daarna de tv één keer, zodat de nieuwe launcher-DLL draait.
2. **Arn0:**
   - Exporteer eerst je instellingen (*Settings → Advanced → Export settings*; die knop verschijnt alleen als `devLogUrl` in je `config.local.js` staat). Anders: noteer je Home-rij en consoles.
   - Installeer daarna `arn0-launcher-rename-0.6.12-unsigned.wgt` over de bestaande Arn0 heen. Instellingen blijven bewaard bij een update op dezelfde plek, niet bij een deïnstallatie.
   - Dit pakket heeft een lege `config.local.js`. Gebruik je weer of devlog, bouw dan zelf uit de patch in `levering/`.

## Let op

- **Versienummer:** Vetro houdt 0.7.3. Een officiële update van Vetro via *Software update* vervangt dit pakket door de officiële versie, zonder deze aanpassingen.
- **Niet ondertekend:** of Apps2Samsung een niet-ondertekend Vetro-pakket met root-integratie zonder problemen installeert, is niet geprobeerd. Lukt het niet, bouw dan zelf een ondertekend pakket (zie `app/docs/INSTALLATION.md`, stap 3) met je eigen certificaat.
