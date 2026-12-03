# Testplan op de tv (deel A en deel B)

Niets hiervan is op een tv geprobeerd. Wat al in tests of in de preview is gecontroleerd, staat in `LEESMIJ.md`.

## Voorbereiding
1. Vetro: noteer in het dashboard bij *Launcher* welke app als custom launcher in de lijst staat: **"Arn0 Launcher"** (origineel) of **"Arn0+"** (fork).
2. Vetro: *Quick settings → General → Settings file → Save settings* (een backup van je Vetro-keuzes).
3. Arn0: eerst je instellingen veiligstellen (zie deel B, stap 1). Vetro-update installeren zoals je dat altijd doet.
4. Houd *Launcher → Open at power-on* in de gaten. Daar staat na elke poging wat Vetro zag ("Opened", "Not opened: an app was already on screen" …).
   De diagnose-export bevat het ook (`launcher.powerOnLast`, `bootTimeline.openedAtPowerOn/openedAtWake`).

## Deel A – Open at power-on

| # | Stap | Verwacht |
|---|---|---|
| A1 | Custom launcher = Arn0, **Open at power-on uit**. Uit/aan met de afstandsbediening, daarna stroom eraf en weer erop. | Precies zoals nu: Live TV of laatste bron, Arn0 pas na Home. |
| A2 | Zet **Open at power-on aan**. Herstart de tv (stroom eraf, 30 s, erop) met Live TV op de **TV-ingang** als laatste bron. | Binnen ~1–2 min na het verschijnen van het beeld opent Arn0 één keer. Daarna niet nog eens. Status: "Opened after the restart". |
| A3 | Druk in A2 direct na het openen op Back / kies een andere app. Wacht 5 minuten. | Arn0 komt niet terug. |
| A4 | Uit/aan met de afstandsbediening (stand-by, minstens 30 s uit). | Arn0 opent één keer na het ontwaken ("Opened after standby"). |
| A5 | Herhaal A4 drie keer achter elkaar. | Elke keer precies één keer open. Nooit twee keer, nooit een lus. |
| A6 | Zet vóór het uitzetten een app op het scherm (bijv. TizenTube) en zet de tv uit/aan. Komt de tv terug in die app: | Arn0 opent er toch overheen (op jouw verzoek, sinds 0.7.4). Zie je niets: kijk op de kaart *Open at power-on* wat er staat ("Last wake … seen" en de chip). |
| A7 | Laatste bron = **HDMI** (console of settopbox), tv uit/aan met de afstandsbediening. | Arn0 opent **niet** ("an HDMI input was on screen"). Dit is bewust: Vetro kan het niet onderscheiden van HDMI-CEC. |
| A8 | **HDMI-CEC/Anynet+**: zet de tv in stand-by, zet de console of settopbox aan zodat die de tv aanzet. | De tv springt naar die HDMI-ingang; Arn0 opent **niet**. |
| A9 | Screensaver: laat de tv bij het aanzetten in de screensaver lopen (als dat lukt). | Arn0 opent niet over de screensaver. |
| A10 | Druk tijdens A2/A4 zelf meteen op Home. | Eén Arn0, geen tweede start of geflits van Samsungs Home. |
| A11 | **Prelaunch:** na A2 en A4, open Arn0 en kijk of de app zijn staat behoudt (focus/scroll) en of er geen dubbele start is (geen twee keer splash). | Eén instantie, naar voren gehaald. |
| A12 | 2021-tv (geen `get_root_app`, bijv. Q80A): zet de optie aan en herhaal A2/A4. | Ook hier opent Arn0 (sinds 0.7.4). |
| A13 | Vetro launcher (niet custom): Open at power-on aan, A2 en A4. | Koude start: zoals nu (#206). Stand-by: Vetro's dock opent één keer. |
| A14 | Zet *Custom launcher* uit (of laat het verwijderen van Arn0 de modus beëindigen). Uit/aan, herstart. | Er opent niets meer; Samsungs Home werkt als vanouds. |
| A15 | *Restore the TV*. Daarna kijken bij Launcher. | Open at power-on staat **uit**. |
| A16 | Arn0's eigen Home-helper: als je die ooit gebruikt hebt, staat er een waarschuwing op de Launcher-pagina. Zonder helper: geen waarschuwing. | Melding alleen als `db/appfw/home_appid` enz. een niet-Samsung-app noemen. |
| A17 | Samsungs Home blijft na alles aan: *Custom launcher → Samsung Home*. | Aan. |

## Deel B – Arn0: apps hernoemen

| # | Stap | Verwacht |
|---|---|---|
| B0 | **Eerst exporteren:** *Settings → Advanced → Export settings* (alleen zichtbaar als `devLogUrl` in je `config.local.js` staat; de waarden komen in de devlog op je computer). Anders: noteer je Home-rij en consoles met de hand. | Je hebt een kopie. |
| B1 | Installeer de nieuwe .wgt **over** de bestaande (zelfde app-id, geen deïnstallatie). | Je instellingen zijn er nog: een update op dezelfde plek behoudt ze, een deïnstallatie niet. |
| B2 | *Settings → Apps on Home →* OK op TizenTube → *Rename* → "YouTube Kids". | Tegel heet "YouTube Kids", YouTube-logo blijft. |
| B3 | Probeer een naam langer dan 18 tekens. | Het veld stopt bij 18. |
| B4 | Hernoem een app zonder logo. | Kleur blijft gelijk, letters volgen de nieuwe naam. |
| B5 | Tv uit/aan en een herstart. | Namen blijven. |
| B6 | *Advanced → Refresh app list*. | Namen blijven. |
| B7 | *Rename* met lege invoer of alleen spaties. | Terug naar de originele naam. |
| B8 | Hernoem opnieuw, dan *Original name · …*. | Terug naar de originele naam. |
| B9 | *All apps*. | Toont de originele namen (bewust). |
| B10 | *Advanced → Reset all settings*. | Eigen namen weg, Home-rij zoals `config.js`. |
| B11 | Consoles → Rename werkt nog als voorheen (28 tekens, leeg = niet opslaan). | Ongewijzigd. |

## Deel C – het dashboard (telefoon en computer, met de tv verbonden)

| # | Stap | Verwacht |
|---|---|---|
| C1 | Open het dashboard. | Het opent op *Launcher & Home → Launcher*; *Open at power-on* staat boven de tabs Vetro launcher / Control center / Custom launcher. |
| C2 | Open elke groep in het menu en elke tab eronder. | Elke kaart laadt; geen lege of dubbele kaarten. |
| C3 | Zet in elke groep één gewone switch om en terug (bijv. Stop Ambient, Alexa, Reduce motion). | Werkt als voorheen, met dezelfde bevestigingen. |
| C4 | Open een *Advanced*-tab (Apps → Uninstall, System → Advanced). | De bevestigingen zijn gelijk aan vroeger. |
| C5 | Typ in *Find a setting* "hbbtv", "dns", "power". | Resultaten met hun plek; een klik opent de juiste tab en markeert de kaart. |
| C6 | Open een oude bladwijzer `http://<tv>:8099/#dns` en `#quick`. | Je komt op *Network & integrations → DNS blocking* en *System & maintenance → Updates and backup*; het adres verandert mee. |
| C7 | Op de telefoon: menu openen, zoeken, met Tab/pijltjes door de tabs (computer). | Menu en zoeken werken; pijltjes wisselen van tab. |

## Updates via je eigen repo (0.7.4)

| # | Stap | Verwacht |
|---|---|---|
| U1 | Na de installatie van 0.7.4: *System & maintenance → Software update → Check for update*. | "Vetro 0.7.4 is up to date" (of iets vergelijkbaars), geen fout over de sleutel. |
| U2 | Later, na een nieuwe release (workflow *Release* met tag `custom-0.7.5`): *Check for update* → *Update*. | De update komt binnen, Vetro start opnieuw en bevestigt zichzelf. |
