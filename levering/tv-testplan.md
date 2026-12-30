# Testplan op de tv

Bijgewerkt voor Vetro 0.7.32, TizenTube 2.9.6 en Arn0 0.6.14. Je hoeft niet alles te doen: begin met *Eerst dit*. De rest is om op terug te vallen als iets niet werkt.

## Eerst dit (nieuw in 0.7.32)

| # | Stap | Verwacht |
|---|---|---|
| N1 | Werk in het dashboard onder *System & maintenance* eerst Vetro bij, dan Arn0 en TizenTube. Herstart de tv. | Elke kaart noemt daarna de nieuwe versie. |
| N1b | Kies daarna boven aan dezelfde pagina *Update everything → Check all*. | Alle drie de onderdelen staan op *Up to date*. |
| N1c | Open Arn0 één keer. Verander daarna in het dashboard bij *Launcher & Home → Arn0 Home* de volgorde, kies *Save* en open een app en dan Arn0 weer. | Arn0 laat de nieuwe volgorde zien en meldt *Aangepast via het dashboard*. |
| N1d | Kies in Arn0 *Instellingen → Weer → Plaats*, typ je woonplaats en kies hem uit de lijst. | Op het startscherm staat de temperatuur naast de datum. |
| N1e | Verander iets in de instellingen van TizenTube, wacht tien seconden, verwijder TizenTube en installeer het opnieuw. | Bij de eerste start herlaadt TizenTube één keer en meldt dat je instellingen terug zijn. |
| N1f | Kies in Arn0 *Instellingen → Geavanceerd → Updates*. | Er staat *Alles is bijgewerkt*, of een lijst met wat er klaarstaat. |
| N1g | Open op je telefoon in het Vetro-dashboard *Launcher & Home → Arn0 Home* en kies bij *Your own photos* een paar foto's, ook een staande. Open daarna Arn0 en ga naar *Instellingen → Achtergrond → Foto*. | Je foto's staan vooraan. Een staande foto is helemaal te zien, met een wazige rand. Bij *Afwisselen* kun je *Alleen eigen foto's* kiezen, en de screensaver volgt dat. |
| N1h | Houd in Arn0 OK ingedrukt op een app en kies *Verplaatsen*. Schuif met links en rechts en druk op OK. Doe hetzelfde bij *Alle apps* en kies *Op Home zetten*. Druk daarna een keer kort op OK. | Het menu komt na iets meer dan een halve seconde. De app staat op de nieuwe plek. Kort drukken opent de app gewoon. |
| N1i | Zet in TizenTube *Video's hervatten waar ik gebleven was* aan. Kijk een paar minuten naar een video en ga terug naar Arn0. Houd OK ingedrukt op TizenTube en kies de video. Doe dat ook een keer nadat je TizenTube helemaal hebt gesloten. | De video staat in het menu en gaat verder waar je was. |
| N1j | Houd in Arn0 OK ingedrukt op het tandwiel. Zet de slaaptimer op 30 min en kies een andere beeldmodus. Open het menu nog een keer. Open Netflix of YouTube, ga terug naar Arn0 en kies *Apps afsluiten*. | Het beeld verandert meteen. Bij *Slaaptimer* staat hoeveel minuten er nog zijn, en de tv gaat na 30 minuten uit. De app is uit de lijst verdwenen. |
| N1k | Zet in TizenTube onder *Videokwaliteit* *Nagesynchroniseerde video's in de originele taal starten* aan. Open een video die YouTube met een Nederlandse stem afspeelt. | De video start met de originele stem. In het menu van de speler kun je nog een andere taal kiezen. |
| N1l | Doe eerst N1 tot en met N1k. Kies dan in het Vetro-dashboard onder *System & maintenance* bij *Check this TV* de knop *Check this TV*. | Je ziet per onderdeel of het werkt. Met *Copy the text* kun je de uitkomst doorsturen. |
| N1m | Kopieer op je telefoon de link van een YouTube-video. Plak hem in het Vetro-dashboard onder *Remote → YouTube link* en kies *Open on the TV*. Doe dit een keer met TizenTube dicht en een keer met TizenTube open. | De video opent beide keren op de tv, na een paar seconden. |
| N2 | Open TizenTube. Open op je telefoon de YouTube-app, op hetzelfde wifi-netwerk, en tik op het cast-symbool. | TizenTube staat in de lijst; een video die je op de telefoon kiest, start op de tv. |
| N3 | Staat hij er niet bij: *TizenTube → Instellingen van YouTube → Koppelen met tv-code*, en vul de code in op je telefoon. | De telefoon is gekoppeld en kan een video starten. |
| N4 | Pauzeer een video twee minuten en speel verder. Spoel daarna een paar keer. | De video gaat gewoon door. |
| N5 | Zet tijdens een video de wifi van de tv (of de router) een minuut uit en weer aan. | TizenTube komt vanzelf terug, of na één keer opnieuw openen van de video. |
| N6 | Haal de stroom van de tv, wacht 30 seconden en zet hem aan. Ga na het openen van Arn0 naar Live TV en wacht vijf minuten. | Arn0 komt niet uit zichzelf terug. |
| N7 | Houd OK ingedrukt op twee video's en kies *Aan wachtrij toevoegen*. Open een andere video en ga omlaag naar de wachtrij. | Beide video's staan er. Lang op OK bij een ervan geeft *Uit wachtrij halen*. Na de video start de wachtrij, en na de laatste stopt hij. |
| N8 | Start TizenTube een paar keer, open wat video's en kijk bij *Instellingen → Deze tv → Snelheidsmeting*, of in het Vetro-dashboard bij *System & maintenance* onder TizenTube. Die tekst kun je kopiëren en naar me sturen. | Je ziet per onderdeel hoe lang het duurde. |

## Voorbereiding
1. Vetro: controleer in het dashboard bij *Launcher* dat **"Arn0 Launcher"** als custom launcher gekozen is.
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
| A7 | Laatste bron = **HDMI** (console of settopbox), tv uit/aan met de afstandsbediening. | Arn0 opent ook over de HDMI-ingang. Zet je *Also over an HDMI input* uit, dan niet ("an HDMI input was on screen"). |
| A8 | **HDMI-CEC/Anynet+**: zet de tv in stand-by, zet de console of settopbox aan zodat die de tv aanzet. | Met *Also over an HDMI input* aan opent Arn0 over de console heen: Vetro kan niet zien wie de tv aanzette. Wil je dat niet, zet die schakelaar dan uit. |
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
| B0 | Kijk in Arn0 bij *Instellingen → Geavanceerd → Instellingen terugzetten*. | Er staat *Kopie bij Vetro van …* met een datum en tijd. |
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

## Updates via je eigen repo

| # | Stap | Verwacht |
|---|---|---|
| U1 | *System & maintenance → Software update → Check for update*, vlak na een update. | De melding dat Vetro up-to-date is, geen fout over de sleutel. |
| U2 | *Go back* op de kaart van Arn0 of TizenTube. | De vorige versie staat er weer, je instellingen blijven. |
