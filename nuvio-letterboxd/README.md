# Letterboxd Sync voor Nuvio

Elke film die je vanaf nu in **Nuvio** uitkijkt, komt automatisch in je **Letterboxd**-dagboek, met de datum waarop je hem keek. In Nuvio verschijnt een catalogus **Gelogd op Letterboxd** met die films.

## Hoe het werkt

```
Nuvio ──(ingebouwde Trakt-scrobble)──▶ Trakt ──(deze addon, elke 10 min)──▶ Letterboxd-dagboek
                                                      │
                                    Nuvio ◀── catalogus "Gelogd op Letterboxd"
```

- Een Nuvio-addon (Stremio-protocol) hoort niet wanneer je een film uitkijkt. Nuvio meldt dat wel aan **Trakt**: een film telt als gekeken vanaf ongeveer 80%. Deze addon leest die Trakt-geschiedenis.
- Letterboxd heeft geen openbare API om te schrijven. De addon logt in met je eigen account en slaat de dagboekregel op zoals de website dat doet. Hetzelfde doet de Jellyfin-plugin [LetterboxdSync](https://github.com/Repressoh/letterboxdsync). Letterboxd kan dit op elk moment veranderen. Lees ook hun gebruiksvoorwaarden.
- Alleen films die na `npm run setup` bekeken zijn, worden gelogd. Je oude Trakt-geschiedenis blijft buiten beschouwing.
- Twee keer dezelfde film op dezelfde dag (bijvoorbeeld een scrobble en een handmatige markering) wordt één keer gelogd. Series slaat de addon over.

## Wat je nodig hebt

- Een computer die **thuis** aan blijft staan, zoals een Raspberry Pi, NAS of pc, met **Node.js 20 of nieuwer**. Letterboxd zit achter Cloudflare, dat verzoeken van cloudservers en vaak ook van VPN's blokkeert.
- Een Trakt-account (gratis).
- Je Letterboxd-gebruikersnaam en -wachtwoord.

## Installatie

1. **Trakt in Nuvio aanzetten.** Log in Nuvio bij de instellingen in op Trakt (onder Integraties of Trakt, afhankelijk van je versie) en laat scrobbelen aanstaan.
2. **Trakt-app aanmaken.** Maak een app aan op <https://developer.trakt.tv> (My Apps). Noteer de *Client ID*. Toont Trakt geen *Client Secret* ("This app signs users in with PKCE"), laat `clientSecret` dan leeg. Zet bij de app-instellingen (Settings) als Redirect URI `urn:ietf:wg:oauth:2.0:oob`, als dat kan.
3. **Configureren:**
   ```sh
   cd nuvio-letterboxd
   cp config.example.json config.json
   ```
   Vul in `config.json` de Trakt-gegevens en je Letterboxd-login in. Gebruik je tweestapsverificatie op Letterboxd? Zet dan tijdens de setup een verse code in `authenticationCode`.
4. **Koppelen en het startmoment vastleggen:**
   ```sh
   npm run setup
   ```
   Je krijgt een code die je op trakt.tv/activate invult. Weigert Trakt dat zonder Client Secret, dan krijg je vanzelf een link: open die, keur goed en plak de code die Trakt toont terug in de terminal. Met `node setup.js --pkce` sla je de eerste methode over. Daarna test de setup de Letterboxd-login.
5. **Starten:**
   ```sh
   npm start
   ```
   Open `http://localhost:7000/` voor de status: wat er gelogd is en wat er misging.
6. **Optioneel: de catalogus in Nuvio.** Ga in Nuvio naar Addons → Installeren via URL en vul `http://<ip-van-die-computer>:7000/manifest.json` in. Weiger Nuvio een http-adres, zet er dan een https-tunnel of reverse proxy voor. Het loggen naar Letterboxd werkt ook zonder deze stap.

Laat de addon blijvend draaien, bijvoorbeeld met `pm2 start index.js --name letterboxd-sync` of een systemd-service.

## Volautomatisch met een eigen Letterboxd-API-sleutel

Heb je van Letterboxd een API-sleutel en -secret gekregen (aanvragen via api@letterboxd.com)? Zet ze in `config.json`:

```json
"letterboxd": {
  "apiKey": "jouw sleutel",
  "apiSecret": "jouw secret",
  "username": "jouwgebruikersnaam",
  "password": "jouwwachtwoord"
},
"mode": "auto",
```

Draai `npm run setup` en daarna `pm2 restart letterboxd-sync`. De addon gebruikt dan de officiële API op `api.letterboxd.com`, zonder Cloudflare-problemen, en elke film komt vanzelf in je dagboek.

## CSV-modus (als Letterboxd de addon blokkeert)

Letterboxd zit achter Cloudflare, en dat kan het inloggen door de addon weigeren, ook vanaf je eigen internetverbinding. Zet dan in `config.json`:

```json
"mode": "csv",
```

Herstart de addon. Elke film die je kijkt komt dan op de statuspagina (`http://<ip>:7000/`) te staan. Zo zet je ze in Letterboxd:

1. Tik op **Download letterboxd-import.csv**.
2. Open **letterboxd.com/import**, kies het bestand en importeer het. Dit lukt op je telefoon, eventueel met de desktopweergave van je browser. Letterboxd toont eerst een voorbeeld.
3. Tik terug op de statuspagina op **Ik heb ze geïmporteerd**. Die films komen dan niet nog eens in een volgend bestand.

In deze modus zijn je Letterboxd-gebruikersnaam en -wachtwoord niet nodig.

## Instellingen (`config.json`)

| Sleutel | Betekenis |
|---|---|
| `mode` | `auto`: met `apiKey` via de officiële API, anders via de website; `csv`: films klaarzetten voor import |
| `timezone` | Tijdzone voor de kijkdatum (standaard `Europe/Amsterdam`) |
| `intervalMinutes` | Hoe vaak Trakt wordt gecontroleerd (standaard 10) |
| `port` | Poort van de addon (standaard 7000) |
| `tags` | Tags voor elke dagboekregel, bijvoorbeeld `["nuvio"]` |
| `dryRun` | `true` toont wat er gelogd zou worden, zonder iets op te slaan |

Andere opdrachten:

- `npm run once` voert één ronde uit en stopt.
- `node setup.js --relogin` koppelt Trakt opnieuw.
- `node setup.js --reset-start` zet "vanaf nu" opnieuw op dit moment.

`config.json` en `data/` bevatten je wachtwoord en tokens. Ze staan in `.gitignore`. Deel ze niet.

## Problemen

- **"Cloudflare blokkeert dit verzoek"**: Letterboxd laat de addon niet inloggen. Gebruik de CSV-modus.
- **Film staat niet in Letterboxd**: kijk op de statuspagina onder *Mislukt*. De addon probeert het tot 5 keer, één keer per ronde.
- **Niets gelogd**: kijk op trakt.tv of de film in je geschiedenis staat. Zo niet, dan heeft Nuvio niet gescrobbeld: controleer stap 1 en kijk de film tot het einde.
