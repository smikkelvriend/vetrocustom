# Deel C – voor en na

Gebouwd volgens het voorstel in `deel-c-inventaris-en-voorstel.md`, met deze keuzes (je liet ze aan mij):

1. De negen groepen staan in het voorstel. *Launcher* is de eerste tab van Launcher & Home, met *Overview* als tweede.
2. Groepsnamen zijn Engels, net als de rest van het dashboard.
3. De Overview van Vetro UI toont alleen de status en een knop naar elk onderdeel. Eén afwijking van het voorstel: de Control center-switch op de Overview bleek geen dubbeling. Hij zet alle kaarten tegelijk aan of uit en onthoudt je keuze. Hij staat nu bovenaan het tabblad Control center, met hetzelfde gedrag.
4. Eén zoekveld, *Find a setting*, bovenaan het menu (ook op de telefoon, in het uitklapmenu).
5. Adressen `#groep/deel` en `#groep/deel/instelling`. Oude namen worden omgeleid.

Alleen herindeling: wat een instelling doet, de API-routes, de opgeslagen state en de bevestigingsteksten zijn gelijk gebleven. Twee titels zijn duidelijker gemaakt:
- "Essential settings" heet nu "Samsung updates";
- "Disable what you don't use" heet nu "Background services you don't use".

## Oude plek → nieuwe plek

| Oude plek | Nieuwe plek |
|---|---|
| Quick settings → General → Software update | System & maintenance → Updates and backup |
| Quick settings → General → Storage (Clear leftovers) | Performance |
| Quick settings → General → Essential settings: Block firmware updates | System & maintenance → **Advanced** |
| Quick settings → General → Essential settings: Disable background app delivery | Apps → Disable and keep removed |
| Quick settings → General → Allow SDB from the local network | Network & integrations → **Advanced** |
| Quick settings → General → Settings file | System & maintenance → Updates and backup |
| Quick settings → General → Restore the TV, Remove Vetro | System & maintenance → **Advanced** |
| Quick settings → Privacy and ads (viewing data, remote support, Wi-Fi presence, tracking) | Privacy & ads → Tracking |
| Quick settings → Privacy and ads → Enable DNS blocking (tweede switch) | vervallen: één switch op Network & integrations → DNS blocking; Tracking toont de status en een knop |
| Quick settings → Voice | Privacy & ads → Voice assistants |
| Quick settings → Disable → Disable HbbTV | Privacy & ads → Tracking |
| Quick settings → Disable → Multi View, Ambient, AirPlay, TV Plus, Vision AI, Gaming Hub, SmartThings, SmartThings Find, Sound Sensor | Performance |
| Quick settings → Disable → Apps you don't use | Apps → Disable and keep removed |
| Quick settings → Uninstall → Uninstall apps that came with the TV | Apps → **Uninstall** (Advanced) |
| Quick settings → Uninstall → Keep removed apps removed | Apps → Disable and keep removed |
| Quick settings → Experimental → Extra performance mode, Quick boot | Performance (met chip *Experimental*) |
| Quick settings → Experimental → Hide remote key guides | Remote → Remapper (met chip *Experimental*) |
| Quick settings → Experimental → Keep TV-Store running | Apps → Disable and keep removed (met chip *Experimental*) |
| Quick settings → Developer settings → Pairing, Update notices, Diagnostic report | System & maintenance → Updates and backup |
| Vetro UI → Overview (switches) | Launcher & Home → Overview (alleen status en knoppen) |
| Vetro UI → Launcher (Vetro launcher, Control center, Custom launcher) | Launcher & Home → Launcher (Open at power-on bovenaan; Samsung Home als "Advanced · Samsung Home" onderaan Custom launcher) |
| Vetro UI → Live TV | Picture & sound → Live TV |
| Vetro UI → On-screen displays | Picture & sound → On-screen displays |
| Settings and controls → Picture and sound (Picture, Audio) + Device → Advanced | Picture & sound → TV picture and sound (Picture, Audio, Advanced picture) |
| Settings and controls → Network and inputs → Inputs | Picture & sound → Inputs |
| Settings and controls → Network and inputs → Network | Network & integrations → Connection |
| Settings and controls → Privacy | Privacy & ads → Privacy status |
| Settings and controls → Device → Information, TV catalog | System & maintenance → TV information |
| Settings and controls → Remote keys | Remote → Send keys |
| Remapper | Remote → Remapper |
| Apps and processes (Apps, Processes, Startup) | Apps → Apps and processes |
| Resource monitor | System & maintenance → Resource monitor |
| Vetro Shards | Shards |
| DNS blocking | Network & integrations → DNS blocking |
| Home Assistant | Network & integrations → Home Assistant |
| Session history | System & maintenance → Session history (de knop onderaan het menu blijft en leidt erheen) |

**Omleidingen:** `#quick`, `#quick/general|privacy|voice|memory|disable|uninstall|experimental|developer`, `#vetroui`, `#vetroui/overview|launcher|tuner|osd`, `#dock`, `#tuner`, `#osd`, `#plugins`, `#remote`, `#apps`, `#processes`, `#startup`, `#dashboard`, `#tvsettings`, `#tvsettings/sound|network|privacy|device|keys`, `#dns`, `#mqtt`, `#actions`. In totaal 32 adressen, elk getest.

## Tests

- **Nieuw: `dashboard-layout.test.cjs`.** Het dashboard wordt getekend met een nep-tv die alles heeft. De test controleert:
  - elk van de 79 instellingen wordt precies één keer getekend, in het deel dat de layout noemt;
  - elke getekende kaart heeft een plek in de layout;
  - geen van de 61 switches staat twee keer op de pagina;
  - alle 32 oude adressen leiden naar de juiste plek, ook in de pagina zelf (het adres wordt bijgewerkt);
  - het zoeken vindt elke instelling op naam en op het laatste woord, en ingetypte HTML blijft tekst.

  Ik heb gecontroleerd dat de test echt faalt als een instelling op de verkeerde plek staat of een switch dubbel is.
- **Aangepast, omdat ze bewust de oude plek controleerden** (elke wijziging staat met een opmerking in de test):
  - `dashboard-v2`: menu-volgorde;
  - `dock-ui`: eerste pagina en menu;
  - `plugins-page`: plek van Shards in het menu;
  - `vetro-ui-page`: Overview-switches en de Control center-switch;
  - `quick-ui`: Quick settings-tabs en de plek van HbbTV, key guides, DNS en Uninstall;
  - `dashboard-states`: General/Developer-indeling;
  - `dashboard-perf`: reads per tab, nu per deel;
  - `update-notices`: stip op System/Shards;
  - `quick-apps-state`: handler op de nieuwe sectie;
  - `build.test`: nieuw servicebestand.
- **Ongewijzigd en geslaagd:** `dashboard-focus` (toetsenbord en focus in het menu), `dashboard-client-states`, `dashboard-auth-xss`, `dashboard.test`.
- **Totaal:** 165 app-suites, 23 rooting-suites, `test_parse_log`, `audit_release` en 6880 dock-checks slagen.

## Prestaties

Elk deel leest alleen wat het toont. De startpagina (Launcher & Home → Launcher) leest de launcher-status en de factory-banner, verder niets. Vroeger opende het dashboard op Quick settings → General, dat vier reads deed.

## Schermafbeeldingen

In `screenshots/`:
- `c-before-*`: vóór de wijziging;
- `c-after-*`: na de wijziging, op telefoon (iPhone 13) en desktop (1400 px).

Er is geen horizontaal scrollen op de telefoon en er zijn geen fouten op de pagina. In de lokale preview werken tv-acties niet; daardoor staat er bij sommige kaarten "Root required" of "TV platform adapter unavailable".

## Nog op een echt dashboard te proberen

- Elke groep openen.
- Een paar switches omzetten in de nieuwe groepen. Hun gedrag is ongewijzigd, maar op een echte tv nog niet bekeken.
- Een oud bladwijzeradres (bijv. `…:8099/#dns`) openen.
- Op de telefoon zoeken via het menu.
