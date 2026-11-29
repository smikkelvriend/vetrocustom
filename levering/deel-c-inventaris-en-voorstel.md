# Deel C – Vetro-dashboard: inventaris en voorstel voor een nieuwe indeling

Status: **gebouwd** (commit `d1cd21c`). Je liet de keuzes aan mij; zie `deel-c-voor-na.md` voor wat er precies is gebouwd en het voor/na-overzicht.

Basis: Vetro `58970ce` (v0.7.3) plus deel A (de nieuwe switch *Open at power-on*). Gelezen uit `app/service/dashboard.js`
(alle schermtekst staat daar; `app/index.html` is de tv-app zelf, niet het dashboard) en nagelopen in de lokale preview
(`cd app && npm start`, 10 menu-items, 22 tabbladen, 901 zichtbare bedieningselementen, waarvan 712 rijen in de app-lijst).
Kaarten die alleen met een verbonden root-agent verschijnen (Quick settings-groepen, wins, tv-instellingen) zijn uit de bron
gehaald (`quick-settings.js`, `quick-wins.js`, de `winCopy`-teksten en de render-functies).

## Verschillen tussen de opdracht en de code

| Opdracht zegt | Code zegt |
|---|---|
| Dashboard in `dashboard.js` **en** `app/index.html` | `index.html` is de tv-app (1920×1080). Het hele dashboard staat in `dashboard.js`. |
| Er zijn oude `#tab`/hash-links en deep links | Er is **geen** hash-routering (`location.hash`/`hashchange` komen niet voor). Wel interne sprongen: `switchPanel('dock'|'tuner'|'osd')`, `data-quick-open="apps|dns"`, `data-open="processes"`, `data-ui-open`, `data-dock-open`, `showUiTab(...)`. Die moeten blijven werken. |
| Zoeken over instellingen (`q`, `DEVICE_QUERY_RE`) | Het zoekveld (`#settingSearch`) zoekt alleen binnen *Settings and controls* (tv-instellingen, netwerk, invoer, apparaat, catalogus). Vetro's eigen instellingen zijn niet doorzoekbaar. |
| Tab `dashboard`, tab `actions` | `dashboard` = *Resource monitor*, `actions` = *Session history*. |
| *Keep removed apps removed* | De commentaar zegt "in the General tab", maar de kaart staat in **Uninstall → Removed apps**. |

## 1. Inventaris

Legenda. **Root**: ja = Vetro voert het via de root-agent uit op de tv; nee = alleen Vetro's eigen voorkeur of alleen lezen.
**Risico**: ⚠ = riskant of moeilijk terug te draaien, met de bevestiging die er nu al is; – = gewoon. **Dubbel**: waar hetzelfde nog meer voorkomt.

### Quick settings → General

| # | Item (schermnaam) | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 1 | Software update: Check for update / Update / Go back to the previous version | knoppen | Ondertekende update van GitHub; rollback | ja | ⚠ Update vraagt een tweede klik ("Confirm: update to …"); rollback heeft geen bevestiging | – |
| 2 | Clear leftovers (+ Refresh) | knop | Wist installatiebestanden, oude logs, caches | ja | ⚠ inline bevestiging "Delete …?" | – |
| 3 | Block firmware and software updates | switch | Stopt en maskeert alle update-diensten | ja | ⚠ firmware-blokkade | – |
| 4 | Disable background app delivery | switch | Stopt Samsungs stille app-installaties | ja | – | – |
| 5 | Allow SDB from the local network (+ Refresh) | switch | Zet SDB open op het lokale netwerk | ja | ⚠ beveiliging, inline bevestiging | – |
| 6 | Settings file: Save settings / Load settings / Apply … | knoppen + bestand | Instellingen exporteren/importeren | deels | ⚠ Apply: bevestiging, kan groepen uitzetten | – |
| 7 | Restore the TV: Review / Restore everything… | knoppen | Zet alles terug wat Vetro veranderde | ja | ⚠ inline bevestiging | – |
| 8 | Remove Vetro: Remove Vetro's saved data… | knop | Wist Vetro's opgeslagen data | ja | ⚠ onomkeerbaar, bevestiging | – |

### Quick settings → Privacy and ads

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 9 | Stop viewing-data collection | switch | ACR, toetslogging en gebruikslogs uit | ja | – | – |
| 10 | Disable Samsung remote support | switch | Stopt remote-support-diensten | ja | – | – |
| 11 | Disable Wi-Fi presence | switch | Stopt Wi-Fi-aanwezigheidsdetectie | ja | – | – |
| 12 | All advertising and tracking (groep) | switch | Schakelt de tracking-onderdelen uit | ja | bevestiging per groep | – |
| 13 | Enable DNS blocking | switch | Blokkeert de opgeslagen domeinen | ja | – | **ja: #79 (DNS blocking-pagina)** |

### Quick settings → Voice

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 14 | All voice assistants | switch | Alle spraakassistenten uit | ja | bevestiging | – |
| 15–17 | Alexa · Google Assistant · Bixby | switch (elk) | Die assistent uit | ja | bevestiging | – |
| 18 | Voice services | switch | Overige spraakdiensten uit | ja | bevestiging | – |

### Quick settings → Disable

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 19 | Disable HbbTV | switch | Rode-knop-app en dienst uit | ja | – | deels: status ook in #64 (alleen lezen) |
| 20 | Disable Multi View autostart | switch | Multi View niet op de achtergrond laden | ja | – | – |
| 21 | Stop Ambient | switch | Ambient stoppen | ja | – | – |
| 22 | Disable AirPlay | switch | AirPlay-ontvanger uit | ja | – | – |
| 23–28 | Samsung TV Plus · Vision AI · Gaming Hub · SmartThings · SmartThings Find · Sound Sensor and Pet Care | switch (elk) | Die functie uitschakelen | ja | bevestiging | deels: per app ook in #72 |
| 29–40 | Apps you don't use: Netflix · Prime Video · YouTube · Apple TV · Internet browser · Gallery · Disney+ · Spotify · Xbox · GeForce NOW · Amazon Luna · Samsung Health (alleen wat op de tv staat) | switch (elk) | Die app uitschakelen | ja | bevestiging | deels: per app ook in #72 |

### Quick settings → Uninstall

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 41 | Uninstall apps that came with the TV (lijst, Uninstall / Retry, link *Apps and processes*) | knoppen | Fabrieksapps verwijderen | ja | ⚠ onomkeerbaar, inline bevestiging | deels: #72 Uninstall per app |
| 42 | Keep removed apps removed (+ *Allow again* per app) | switch + knoppen | Verwijderde apps blijven weg | ja | – | – |

### Quick settings → Experimental

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 43 | Extra performance mode | switch | Sluit achtergrond-apps na 15 min | ja | experimenteel | – |
| 44 | Quick boot | switch | Vetro en launcher eerder starten | ja | experimenteel | – |
| 45 | Hide remote key guides | switch | Afstandsbedieningsplaatjes niet tonen | ja | experimenteel | – |
| 46 | Keep TV-Store running with the TV | switch | Start-at-boot-vlag van TV-Store terugzetten | ja | experimenteel | – |

### Quick settings → Developer settings

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 47 | Require pairing (Show a code / Pair and turn on / Turn pairing off / Refresh) | switch + knoppen | Dashboard alleen voor gekoppelde browsers | nee | ⚠ uitsluiten mogelijk, bevestiging | – |
| 48 | Update notices (`autoUpdateCheck`) | switch | Automatisch op updates controleren | nee | – | – |
| 49 | Diagnostic report: include components (`diagComponents`) + Download report | switch + knop | Diagnoserapport downloaden | deels | – | – |
| 50 | Factory test-banner: Turn off the factory test | knop (alleen als actief) | Fabriekstest-kleurmodus uit | ja | – | – |

### Vetro UI → Overview

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 51 | Launcher (switch, *Choose a launcher*, *Switch*) | switch | Vetro launcher aan/uit | ja | bevestiging | **ja: #53** |
| 52 | Live TV · Control center · Volume bar · Number pad (+ *Open the Remapper*) | switch (elk) | Zelfde als hun eigen pagina's | ja | – | **ja: #61, #57, #62, #63** |

### Vetro UI → Launcher (Vetro launcher · Control center · Custom launcher)

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 53 | Vetro launcher (+ Refresh, Rebuild app list) | switch | Home opent Vetro's launcher; Autorun Smart Hub uit | ja | bevestiging | **ja: #51** |
| 54 | Open at power-on (**nieuw, deel A**) | switch | Launcher één keer openen bij aanzetten/ontwaken | nee (voorkeur) | – | – (één plek: tab van de actieve modus) |
| 55 | App row: Use Samsung's row again | knop | Eigen rij terug naar Samsungs rij | ja | – | – |
| 56 | TV-Store in All apps · HDMI sources on Home · HDMI source images · Connected sources only · Hide TV on Sources · Reduce motion · Close idle Samsung Home · Fix TizenTube | switch (elk) | Launcher-voorkeuren | ja (herstart) | – | – |
| 57 | Control center: kaarten Tasks · Audio · Picture · Sleep · Shard-kaarten, volgorde (Apply order / Cancel) | switch (elk) + volgorde | Kaarten onder de app-rij | ja | – | **ja: #52** |
| 58 | Custom launcher: app kiezen, *Use this app*, switch, *Use … instead* | select + switch | Eigen app op de Home-knop | ja | bevestiging | – |
| 59 | Samsung Home (groep `samsung-home`) | switch | Samsung Home uitschakelen | ja | ⚠ tv kan niet opstarten (Q80A), bevestiging | – |
| 60 | Waarschuwing *andere Home-helper* (**nieuw, deel A**) | melding | Arn0's helper actief | nee (alleen lezen) | – | – |

### Vetro UI → Live TV · On-screen displays

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 61 | Vetro TV Tuner (+ Show tuner now, Refresh); *Remote buttons* (uitleg) | switch + knoppen | Vetro's tuner over live tv | ja | bevestiging | **ja: #52** |
| 62 | Volume bar + positie (left/right/top/bottom/hidden) | switch + keuze | Vetro's volumebalk | ja | bevestiging bij conflict | **ja: #52** |
| 63 | Number pad | switch | Vetro's 123-pad | ja | bevestiging bij conflict | **ja: #52** |

### Settings and controls

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 64 | Privacy (HbbTV, Do Not Track, ACR, advertising ID …) | alleen lezen | Privacystatus van de tv | ja (lezen) | – | deels #19 |
| 65 | Picture / Advanced picture / Audio: elke tv-instelling (select + Save) | select + knop per item | Tv-instelling schrijven | ja | per item (alleen schrijfbare) | – |
| 66 | Audio: Volume − / Volume + / Toggle mute | knoppen | Volumetoetsen sturen | ja | – | deels #69 |
| 67 | Network (alleen lezen) + *Open DNS blocking* | knop | Netwerkinfo | ja (lezen) | – | – |
| 68 | Inputs: knop per bron + Refresh inputs | knoppen | Naar die bron schakelen | ja | – | – |
| 69 | Remote keys: toetsen sturen (pijlen, OK, Back, Home …) | knoppen | Virtuele afstandsbediening | ja | – | deels #66 |
| 70 | Information · TV catalog (alleen lezen) | lijst | Model, firmware, menucatalogus | ja (lezen) | – | – |
| 71 | Search settings (`#settingSearch`) + Refresh values | zoekveld | Zoekt alleen binnen deze pagina | – | – | – |

### Apps and processes · Resource monitor

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 72 | Apps: zoeken, filters, Refresh; per app: Disable/Enable app, Stop, Uninstall, Start at boot, Auto restart, Open | knoppen per app | Beheer per app | ja | ⚠ Uninstall/Disable systeem-apps, bevestiging | deels: #23–41 |
| 73 | Processes: zoeken, soort, *Manage component* | knoppen | Procesoverzicht | ja | – | – |
| 74 | Startup: App flags / System services, Refresh | knoppen | Opstartvlaggen bekijken | ja | – | – |
| 75 | Resource monitor: Start live · 2 min, *Apps and processes →* | knoppen | CPU/RAM/schijf/netwerk | ja (lezen) | – | – |

### Remapper · Vetro Shards · DNS blocking · Home Assistant · overig

| # | Item | Soort | Wat het doet | Root | Risico | Dubbel |
|---|---|---|---|---|---|---|
| 76 | Remapper: apparaat, Start listening, toets, actie, doel-app/toets, wanneer, Save shortcut, Delete shortcut | velden + knoppen | Sneltoetsen op de afstandsbediening | ja | – | – |
| 77 | Remote interception (`#filter`) | switch | Onderschept toetsen voor Vetro | ja | – | – |
| 78 | Vetro Shards: switch per Shard, Remove, Resume Shards, Retry, catalogus laden/installeren, bestand laden, Developer mode | switch + knoppen | Plugins beheren | ja | ⚠ Remove / installeren van derden, bevestiging | – |
| 79 | DNS blocking: switch (`#dnsEnabled`), domeinen, Save domains, Observe requests, kandidaten toevoegen | switch + velden | Domeinen blokkeren | ja | – | **ja: #13** |
| 80 | Home Assistant: verbinding (aan, host, poort, gebruiker, wachtwoord, wachtwoord wissen, TLS, CA, prefix, naam), Save configuration, regels (Add rule, aan/uit, Delete rule) | velden + knoppen | MQTT-koppeling | nee | – | – |
| 81 | Session history | lijst | Logboek van deze sessie | nee | – | – |
| 82 | About Vetro · Sign out | knoppen | Info / uitloggen | nee | – | – |

**Gevonden dubbelingen:** de vijf switches op *Vetro UI → Overview* (#51/#52) staan ook op hun eigen pagina; *Enable DNS blocking* staat in
Quick settings én op de DNS-pagina (#13/#79). Gedeeltelijk overlappend (verschillende reikwijdte, geen echte dubbeling): app-groepen en
fabrieksapps (#23–41) tegenover beheer per app (#72), HbbTV (#19/#64) en de volumetoetsen (#66/#69).

## 2. Voorstel: nieuwe indeling

De schermtekst van het dashboard is Engels, dus de groepsnamen ook (Nederlands tussen haakjes). Negen groepen in het zijmenu, in deze volgorde.
Binnen elke groep staat het veelgebruikte bovenaan. Riskante dingen staan onderaan in een blok **Advanced** (inklapbaar, met dezelfde bevestigingen als nu).
Experimentele instellingen krijgen een chip *Experimental* op hun nieuwe plek, in plaats van een eigen tab.

| Groep | Korte uitleg (komt onder de titel) | Inhoud (# uit de inventaris) | Advanced (onderaan) |
|---|---|---|---|
| **Launcher & Home** (Launcher & Home) | What Home opens and what the TV shows when it comes on. | Vetro launcher (#53) · Custom launcher (#58) · **Open at power-on (#54) en de helper-waarschuwing (#60)** · App row (#55) · launcher-voorkeuren (#56) · Control center (#57) | Samsung Home uitschakelen (#59) |
| **Picture & sound** (Beeld & geluid) | Live TV, Vetro's on-screen displays and the TV's own picture and sound settings. | Vetro TV Tuner (#61) · Volume bar (#62) · Number pad (#63) · Picture / Advanced picture / Audio (#65) · volumetoetsen (#66) · Inputs (#68) | – |
| **Privacy & ads** (Privacy & reclame) | What the TV sends about you, and the voice assistants that listen. | Stop viewing-data collection (#9) · All advertising and tracking (#12) · Disable HbbTV (#19) · Remote support (#10) · Wi-Fi presence (#11) · Voice assistants (#14–18) · Privacy status, alleen lezen (#64) · link naar DNS blocking | – |
| **Performance** (Prestaties) | Free memory and start faster. | Disable Multi View autostart (#20) · Stop Ambient (#21) · Disable AirPlay (#22) · TV Plus, Vision AI, Gaming Hub, SmartThings … (#23–28) · Clear leftovers (#2) · Extra performance mode (#43, *Experimental*) · Quick boot (#44, *Experimental*) | – |
| **Remote** (Afstandsbediening) | Shortcuts, key interception and Samsung's key pop-ups. | Remapper (#76) · Remote interception (#77) · Send keys (#69) · Hide remote key guides (#45, *Experimental*) | – |
| **Apps** (Apps) | Every app on the TV: disable, remove, keep removed. | Apps and processes (#72–74) · Apps you don't use (#29–40) · Keep removed apps removed (#42) · Disable background app delivery (#4) · Keep TV-Store running (#46, *Experimental*) | Uninstall apps that came with the TV (#41) |
| **Shards** (Plugins) | Add-ons that extend Vetro. | Vetro Shards (#78) | Developer mode, bestand laden |
| **Network & integrations** (Netwerk & integraties) | DNS blocking, Home Assistant and how the TV is connected. | DNS blocking (#79, **één switch**) · Home Assistant / MQTT (#80) · Network, alleen lezen (#67) | Allow SDB from the local network (#5) |
| **System & maintenance** (Systeem & onderhoud) | Updates, diagnostics, backups and putting the TV back. | Software update (#1) · Update notices (#48) · Settings file (#6) · Diagnostic report (#49) · Resource monitor (#75) · Information / TV catalog (#70) · Session history (#81) · Require pairing (#47) | Block firmware and software updates (#3) · Restore the TV (#7) · Remove Vetro (#8) · Factory test (#50, alleen als actief) |

Wat er daarmee verandert:

- **Dubbelingen weg.** *Vetro UI → Overview* blijft als overzicht met status en *Open*-knoppen, maar zonder eigen switches (nu #51/#52).
  *Enable DNS blocking* (#13) verdwijnt uit Privacy en wordt daar een link; de switch staat alleen nog op de DNS-pagina (#79).
- **Open at power-on** staat op één vaste plek onder Launcher & Home, in plaats van op het tabblad van de actieve modus.
- **Zoeken:** één zoekveld bovenaan het zijmenu dat alle instellingen van alle groepen vindt (titel, uitleg en een paar trefwoorden),
  en naar de kaart springt. Het huidige zoeken binnen de tv-instellingen blijft.
- **Links:** nieuwe adressen `#launcher-home`, `#picture-sound`, `#privacy-ads`, `#performance`, `#remote`, `#apps`, `#shards`,
  `#network`, `#system`, plus `#<groep>/<kaart>` voor één instelling. De oude tab-namen worden omgeleid: `#quick` → `#system`,
  `#quick/privacy` → `#privacy-ads`, `#vetroui/launcher` en `dock` → `#launcher-home`, `#vetroui/tuner` en `tuner` → `#picture-sound`, `#dns` en `#mqtt` → `#network`, `#tvsettings` → `#picture-sound`, `#dashboard` → `#system/monitor`, `#actions` → `#system/history`, enzovoort. De interne sprongen (`switchPanel`, `data-quick-open`, `data-open`, `data-ui-open`) wijzen naar de nieuwe plek.
- **Onveranderd:** wat elke instelling doet, de API-routes, opgeslagen state, bevestigingsteksten, escaping, `DESIGN.md`/`tokens.css`
  (alleen bestaande klassen), toetsenbord en focus, mobiele weergave.

## 3. Wat ik je vraag om goed te keuren

1. De negen groepen en de indeling hierboven (of wat je wilt verschuiven).
2. Engelse groepsnamen in het dashboard (zoals de rest van de schermtekst), of toch Nederlands?
3. De Overview van Vetro UI zonder eigen switches (alleen status en *Open*).
4. Eén zoekveld voor alle instellingen. Dat is nieuw gedrag, geen pure herindeling.
5. De nieuwe hash-adressen. Oude links bestaan nu niet; ik voeg routering toe en leid de oude tab-namen om.

Daarna bouw ik het als een eigen commit, los van deel A, met tests voor: elke instelling precies één keer bereikbaar, de omleidingen en
het zoeken. Daarbij komen schermafbeeldingen voor en na op telefoon- en desktopbreedte. De schermafbeeldingen "voor" staan al in `screenshots/c-before-*`.
