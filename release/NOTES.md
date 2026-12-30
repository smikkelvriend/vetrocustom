Vetro 0.7.32 (eigen versie, op basis van de officiële Vetro 0.7.9), Arn0 Launcher 0.6.14 met eigen app-namen en TizenTubeOld 2.9.6 (de bijgehouden versie van whoisjayd, met reparaties). De pakketten zijn **niet ondertekend**: installeer ze met Apps2Samsung als eigen `.wgt`, dan ondertekent Apps2Samsung ze voor jouw tv.

**Nog niet op een tv geprobeerd.** Alles is getest met de testsuites en in de browser-preview. Volg het testplan in `levering/tv-testplan.md`.

## Bestanden

| Bestand | Wat |
|---|---|
| `vetro-custom-<versie>-unsigned.wgt` | Vetro, het volledige pakket met root-integratie, door de release-workflow gebouwd uit deze repo na alle tests |
| `arn0-launcher-rename-0.6.14-unsigned.wgt` | Arn0 Launcher, uit de map `arn0/` van deze repo (origineel `b35c292` met Rename en Original name) |
| `TizenTubeOld-2.9.6-unsigned.wgt` | TizenTube voor oudere Tizen-tv's, uit de map `tizentube/` van deze repo (whoisjayd/TizenTube `a1d9220`, de bijgehouden versie van TizenTube, GPL-3.0, met reparaties) |
| `SHA256SUMS` | Controlesommen |

## Nieuw in 0.7.32

- **TizenTube 2.9.6: je telefoon koppelen kan nu.** Dat werkte in deze versie nooit. Open de YouTube-app op je telefoon, tik op het cast-symbool en kies TizenTube. Met een nagebootste telefoon werkt het; met een echte telefoon en tv nog niet geprobeerd.
- **Arn0 0.6.14: je eigen foto's als achtergrond en screensaver.** Voeg ze vanaf je telefoon toe in het Vetro-dashboard onder *Launcher & Home → Arn0 Home*, en kies ze op de tv bij *Instellingen → Achtergrond*. Je foto's blijven op je tv.
- **Arn0 0.6.14: OK vasthouden.** Houd OK ingedrukt op een app om die te verplaatsen, een andere naam te geven of van Home te halen. Bij *Alle apps* zet je er een app mee op Home.
- **Slaaptimer, beeldmodus en apps afsluiten in Arn0.** Houd OK ingedrukt op het tandwiel.
- **Zelftest in het dashboard.** Onder *System & maintenance* laat *Check this TV* per onderdeel zien of het op jouw tv werkt, met een tekst die je kunt doorsturen. De test verandert niets.
- **YouTube-link vanaf je telefoon.** Plak een link in het dashboard onder *Remote → YouTube link* en de video opent in TizenTube.
- **Originele taal in TizenTube.** Een nieuwe instelling laat nagesynchroniseerde video's met de originele stem beginnen. Staat standaard uit.
- **Verder kijken vanuit Arn0.** Houd OK ingedrukt op TizenTube en je ziet je laatste drie onafgekeken video's. Zet daarvoor in TizenTube *Video's hervatten waar ik gebleven was* aan.
- **TizenTube 2.9.6: betere wachtrij.** De wachtrij blijft 12 uur bewaard als je TizenTube sluit of de tv uitzet. Houd OK ingedrukt op een video in de wachtrij om hem eruit te halen.
- **TizenTube 2.9.6: reparaties.**
  - Valt de wifi weg, dan blijft TizenTube niet meer minutenlang wachten. Na een stroomstoring blijft het proberen in plaats van te stoppen op "Proxy Connection Broken".
  - Sponsorstukken werden soms gemist: als er op hetzelfde moment ook een ander stuk begon, of als de video meteen met reclame begon.
  - Een cijfertoets spoelde tot drie keer per druk, en ook als je een cijfer typte in het zoekvak.
  - Koos je een kwaliteit die een video niet heeft, dan kreeg je de hoogste (bijvoorbeeld 4K in plaats van 1080p). Nu krijg je de beste daaronder.
  - *Uit zijbalk verwijderen* werkt nu ook voor kanalen die YouTube er zelf in zet.
  - De knop "Alles afspelen" was onleesbaar (wit op wit) als je erop stond.
  - *Verder kijken* onthield soms de plek van de ene video bij de volgende.
  - Een snelheid die je tijdens een video kiest, blijft nu ook na het spoelen staan.
  - Een slaaptimer die door stand-by was onderbroken, stopte later een andere video.
  - Zette je een video twee keer in de wachtrij, dan bleef de wachtrij eindeloos rondgaan.
  - Geblokkeerde kanalen en verborgen video's kwamen toch terug als Shorts in de zoekresultaten.
  - *Vernieuwen* in de zijbalk deed niets.
  - Een back-up van je instellingen zette de startpagina en de stijl van de ondertitels niet terug.
  - DeArrow kiest nu de beste titel en laat het teken ">" weg.
  - Een pagina die je al eens opende, gaat sneller open: TizenTube vraagt niet steeds opnieuw om titels die DeArrow niet heeft. Ligt de server van DeArrow eruit, dan wachten pagina's er niet meer op.
  - De instellingen gaan de eerste keer sneller open, en een keuzelijst begint bij je huidige keuze.
  - Tijdens het kijken en opstarten doet TizenTube minder werk op de achtergrond.
- **Startscherm van Arn0 indelen op je telefoon.** In het dashboard onder *Launcher & Home → Arn0 Home* zet je apps en consoles in volgorde, geef je ze een naam, en voeg je ze toe of haal je ze weg. Na *Save* laat Arn0 het zien zodra het weer in beeld komt.
- **Eén back-up van alles.** *Export settings file* in het dashboard bewaart nu ook de instellingen van Arn0 en TizenTube. Handig vóór een fabrieksreset of voor een andere tv.
- **Je TizenTube-instellingen blijven ook bewaard.** Verwijder je TizenTube en installeer je het opnieuw, dan komen ze vanzelf terug. De pincode moet je opnieuw instellen.
- **Je Arn0-instellingen blijven bewaard.** Vetro houdt een kopie bij. Verwijder je Arn0 en installeer je het opnieuw, dan komen je instellingen vanzelf terug. Met de hand kan ook: *Instellingen → Geavanceerd → Instellingen terugzetten*.
- **Bijwerken met de afstandsbediening.** In Arn0 bij *Instellingen → Geavanceerd → Updates* zoek en installeer je updates van Vetro, Arn0 en TizenTube. Zet *Melding bij updates* aan en je ziet een stip op het tandwiel als er iets klaarstaat. Dit werkt vanaf de eerstvolgende update na deze.
- **Het weer op je startscherm.** Kies in Arn0 bij *Instellingen → Weer* je plaats. De temperatuur staat dan naast de datum en op de screensaver. Zonder plaats vraagt Arn0 niets op.
- **Alles bijwerken met één knop.** In het dashboard onder *System & maintenance* staat nu *Update everything*: *Check all*, dan *Update all*. Arn0 en TizenTube gaan eerst en Vetro als laatste. Daarna kun je er de tv herstarten. Deze knop is er pas als 0.7.32 op je tv staat, dus de eerste keer werk je nog los bij.
- **Updates van Arn0 en TizenTube:** installeer je een app opnieuw, dan ziet Vetro voortaan welke versie er echt op staat.
- **Openen bij aanzetten:** na een stroomstoring opent Arn0 niet meer onverwacht een tweede keer.
- **Arn0 0.6.14:** het geluidje bij het navigeren hield de geluidsuitgang van de tv altijd open, ook terwijl je iets anders keek. Nu gaat die dicht zodra je Arn0 verlaat.
- **Arn0 0.6.14:** is de tv net aan en nog te druk, dan haalt Arn0 de lijst met apps vanzelf opnieuw op. Het weer op de screensaver wordt nu elk uur bijgewerkt, en de screensaver springt na een stroomstoring niet meer meteen aan.
- Werk eerst Vetro bij, dan Arn0 en TizenTube, en herstart daarna de tv. **Nog niet op een tv geprobeerd.**

## Nieuw in 0.7.31

- **TizenTube 2.9.5: snelheidsmeting.** Onder *TizenTube-instellingen → Deze tv → Snelheidsmeting* zie je hoe lang de laatste start duurde en welk deel de meeste tijd kostte. Ook staan er gemiddelden voor starten, een video openen en een pagina laden. De cijfers blijven op je tv.
- Werk eerst Vetro bij, dan TizenTube, en herstart daarna de tv. **Nog niet op een tv geprobeerd.**

## Nieuw in 0.7.30

- **TizenTube 2.9.4: sneller laden.**
  - De verbinding met YouTube blijft open. Eerst maakte de tv voor elke pagina, elke kanaalfoto en elk stukje video een nieuwe verbinding.
  - Het beginscherm wordt sneller klaargezet, en de titels van DeArrow komen sneller binnen.
  - TizenTube opent sneller: het startscherm wacht niet meer onnodig op zijn eigen service.
  - Tijdens het kijken doet TizenTube minder werk op de achtergrond.
- **Opgelost:** na het spoelen bleef de oude download openstaan. Breekt een download halverwege af, dan blijft de speler niet meer wachten.
- **Opgelost:** zonder in te loggen was het beginscherm van TizenTube leeg. Nu staat er weer dat je kunt zoeken of inloggen.
- **Arn0 0.6.13: nu ook in het Nederlands.** Menu's, instellingen, meldingen, datum en weer zijn vertaald. Staat je tv op Nederlands, dan start Arn0 in het Nederlands. Wisselen kan onder *Instellingen → Weergave → Taal*. Het Lab blijft Engels.
- **Volgorde:** werk eerst Vetro bij, dan TizenTube, en herstart daarna de tv. Zonder herstart blijft de oude TizenTube-service draaien.
- Een herinstallatie is niet nodig. **Nog niet op een tv geprobeerd.**

## Nieuw in 0.7.29

- **Officiële Vetro 0.7.9 verwerkt** (daarin zitten ook 0.7.7 en 0.7.8). Je eigen onderdelen blijven ongewijzigd: Openen bij aanzetten, Arn0 vooraan als de tv uitgaat, het gegroepeerde dashboard, updates uit deze repo (met je eigen sleutel) en de Arn0-updates.
- **Nieuw van de officiële Vetro:**
  - *Volume van een receiver, bluetooth of optisch* op de volumebalk (experimenteel, staat uit). Voor geluid via een HDMI ARC/eARC-receiver, een bluetooth-speaker of de optische uitgang. Staat onder *Beeld & geluid → Schermweergaven*.
  - De software-updatekaart meldt pas "gelukt" zodra de tv de nieuwe versie bevestigt, en zegt zonder te gissen wanneer de tv terugvalt op de vorige versie.
  - Een geïnstalleerde *Vetro Root Companion* die jouw tv niet nodig heeft, wordt nu als overbodig aangewezen, met de stappen om hem te verwijderen.
  - Het diagnoserapport heeft nu extra opties voor de firmware-sleutel en een volledig rapport (op de tv versleuteld voor de ontwikkelaar); standaard staan die uit.
- De tv kan bijwerken via *Systeem & onderhoud → Software-update* (en Arn0 via de Arn0 Launcher-kaart). Er is **geen herinstallatie** nodig: het `shell`-nummer is niet verhoogd, dus de update komt gewoon binnen op de tv.
- Alle testsuites slagen (app, rooting, dock, tuner, Root Companion). **Nog niet op een tv geprobeerd.**

## Nieuw in 0.7.28

- **TizenTube 2.9.3: alle functies nagelopen, en veel fouten opgelost.**
  - De pincode kun je nu met de pijltjes en OK invoeren. Eerst had je cijfertoetsen nodig, en die zitten niet op de meeste Samsung-afstandsbedieningen.
  - De wachtrij slaat geen video's meer over als je er op het beginscherm een voorbeeld van zag, en een tweede wachtrij speelt nu gewoon af.
  - De slaaptimer onthoudt zijn tijd als YouTube opnieuw laadt.
  - De mini-speler is weer zichtbaar in de nieuwe ontwerpen.
  - *Scherm uitschakelen* geeft een echt zwart scherm. Met een willekeurige toets komt het beeld terug.
  - De back-up van je instellingen is leesbaar: de tekst staat niet meer over de QR-code.
  - *Terug* en de naam van het hoofdstuk staan niet meer over het eindscherm of over andere video's.
  - De rode knop opent meteen *Ontwerp kiezen*.
  - De klok is ook op lichte foto's goed te lezen.

## Nieuw in 0.7.27

- **TizenTube 2.9.2: de speler is netter en je springt sneller.**
  - Hoofdstukken: met de kanaalknop omhoog ga je naar het volgende hoofdstuk, met omlaag terug. In het tandwielmenu van de speler staat ook een lijst om uit te kiezen.
  - De slaaptimer staat nu ook in het tandwielmenu van de speler.
  - De pictogrammen en de titel in de speler zijn goed leesbaar op lichte video's, en het beeld erboven is juist helderder.
  - *Naar het hoogtepunt* (SponsorBlock) heeft een ster, zodat je het niet verwart met *Volgende*.
  - Titels op de zoekpagina zien er hetzelfde uit als op het beginscherm, en *Nacht* dimt daar nu ook.
  - Het menu bij lang drukken laat de grote foto staan. Valt het internet weg, dan zie je geen kapotte plaatjes meer.

## Nieuw in 0.7.26

- **TizenTube 2.9.1**, nu ook getest in dezelfde browserversie als die van je tv:
  - Het beginscherm laadt na het opstarten niet meer onnodig een tweede keer. Daardoor sprong je selectie terug.
  - Bij een nieuwe titel zag je nog even het filmpje van de vorige video. Nu zie je de foto tot het juiste filmpje speelt.
  - Teksten die soms in het Engels bleven staan, zijn nu altijd Nederlands.
  - Lange titels worden bovenaan minder snel afgekapt.

## Nieuw in 0.7.25

- **TizenTube 2.9.0, nieuw:**
  - *Accentkleur*: kies zelf de kleur van *Afspelen* en *Abonneren*.
  - *'s Avonds automatisch Nacht*: vanaf een uur dat jij kiest, tot 7:00.
  - Hoofdstukken in de speler, als de maker ze in de beschrijving heeft gezet: de naam staat boven de tijdlijn, en je ziet waar elk hoofdstuk begint.
  - *Zappen* en *Krant*: de kanaaltoetsen van de afstandsbediening werken, je ziet hoe ver je al was, en bij *Zappen* gaat de balk na 6 seconden weg.
- **Opgelost:**
  - De SponsorBlock-stukken verdwenen tijdens het spoelen. Ze blijven nu staan.
  - Een video kon even zwart worden terwijl het voorbeeld laadde.
  - In de beschrijving stond nog het aantal likes.
  - De grijze vlakken achter de iconen in de speler zijn weg.
- **Volgorde:** werk eerst Vetro bij, dan TizenTube, en herstart daarna de tv.

## Nieuw in 0.7.24

- **TizenTube 2.8.2:** in het ontwerp *Compact* was de titel in de speler flets. Die is nu goed te lezen.

## Nieuw in 0.7.23

- **TizenTube 2.8.1:** in *Krant* en *Zappen* kom je na *Terug* altijd weer bij de video die je koos, ook als je heel snel was. De naam en uitleg op een kanaalpagina zijn nu ook bij een lichte banner goed te lezen.

## Nieuw in 0.7.22

- **TizenTube 2.8.0 met vijf extra ontwerpen.** Druk op de groene knop en kies *Ontwerp kiezen*. Loop door de lijst: links zie je meteen hoe het beginscherm en de speler eruitzien, met je eigen video's. Druk op OK om een ontwerp te gebruiken.
  - *Uitgelicht*: het ontwerp dat je al had. Dit blijft de standaard.
  - *Bioscoop*: de foto en het voorbeeld over de volle breedte.
  - *Compact*: een lage balk bovenaan, twee rijen video's in beeld.
  - *Nacht*: gedimd, voor in het donker.
  - *Krant*: lijkt niet op YouTube. Een genummerde lijst met grote titels op licht papier.
  - *Zappen*: lijkt niet op YouTube. Eén video vult het scherm; met omhoog en omlaag ga je naar de volgende.
  - *Origineel YouTube* staat er ook tussen.
- **Krant en Zappen:** OK speelt af, naar rechts voor *Later kijken* en *Naar kanaal*, naar links voor het menu. Zoeken, kanalen en de bibliotheek blijven schermen van YouTube, in de kleuren van het ontwerp.
- **Opgelost:** het instellingenmenu werd bovenaan verdonkerd, de foto verdween al voordat het voorbeeld speelde, er kon een leeg videovak achterblijven op het zoekscherm, en sommige menuregels misten hun pictogram.
- **Volgorde:** werk eerst Vetro bij, dan TizenTube, en herstart daarna de tv.

## Nieuw in 0.7.21

- **TizenTube 2.7.2:**
  - Geen rondjes meer om de knoppen in de speler.
  - Het reactiepaneel heeft weer zijn volle breedte: niets steekt er rechts meer uit (zoals het vak "Open de app YouTube voor mobiel").
  - Onder de duim-omhoog staat geen aantal likes meer, ook niet met het nieuwe ontwerp uit.

## Nieuw in 0.7.20

- **TizenTube 2.7.1: het nieuwe ontwerp ziet er nu uit zoals het gekozen voorbeeld.**
  - Beginscherm: bovenaan het kanaal met plaatje en abonnees, de titel, een korte beschrijving en de knoppen *Afspelen*, *Later kijken* en *Naar kanaal*. Druk vanaf de eerste rij omhoog om bij de knoppen te komen. Rechtsboven de klok, en tijdens het voorbeeld een *Voorbeeld*-balk met luidspreker.
  - Onder elke video de titel, dan het kanaal, dan weergaven · hoe oud.
  - Speler: *Terug* en de klok bovenin, het kanaal boven een grote titel, de tijd als "17:24 / 1:02:44", rustige knoppen en een rode *Abonneren*.
  - Reacties: rechts naast de video, zonder kaarten; de reactie waar je staat heeft een witte rand.
- **Nog steeds 3 video's per rij** en geen kanaalplaatjes onder de video's: YouTube legt het aantal per rij vast en stuurt die plaatjes niet mee.
- **Volgorde:** werk eerst Vetro bij, dan TizenTube, en herstart daarna de tv.

## Nieuw in 0.7.19

- **TizenTube 2.7.0 met een nieuw ontwerp, meteen aan.**
  - Het beginscherm toont alleen aanbevolen video's, in één raster van 3 per rij.
  - Bovenaan staat een grote uitgelichte video. Na 3 seconden speelt het voorbeeld daar met geluid.
  - Geen onderwerpknoppen en geen Shorts. Livestreams blijven.
  - Het menu links heeft alleen Zoeken, Home, Abonnementen, Bibliotheek en Instellingen.
- **Terug naar het origineel:** druk op de groene knop. *Nieuw ontwerp* (in het Engels *New design*) staat bovenaan de TizenTube-instellingen. Uitzetten geeft meteen het originele YouTube-ontwerp terug.
- **Alle SponsorBlock-stukken zijn zichtbaar op de tijdlijn van de speler.**
- **Volgorde:**
  1. Werk eerst Vetro bij (*Software update*).
  2. Druk daarna op de TizenTube-kaart op *Check for update* en *Update*.
  3. Herstart dan de tv.

## Nieuw in 0.7.18

- **TizenTube 2.6.1: geen eindtijd en likes/dislikes meer in de speler.** De tekst linksboven ("Eindigt om …", "… likes, … dislikes") is helemaal weg, ook uit de instellingen.
- **Volgorde:** werk eerst Vetro bij (*Software update*), druk daarna op de TizenTube-kaart op *Check for update* en *Update*, en herstart dan de tv.

## Nieuw in 0.7.17

- **TizenTube 2.6.0 met de nieuwste functies.** TizenTube is nu gebaseerd op de bijgehouden versie van whoisjayd. Nieuw: verder kijken waar je gebleven was, Shorts op het beginscherm, pauzeren als je naar een andere app gaat, video's uit je geschiedenis halen, kanalen blokkeren (ook vanuit de speler), abonneren via lang indrukken, snelheid wisselen met een knop, kiezen hoeveel je vooruit/terug spoelt, een pincode, ondertitelkeuzes, SponsorBlock en DeArrow, en een nieuw instellingenmenu in het Nederlands. De reparaties van de spelerbalk en het opstarten zitten er nog in.
- **Na een TizenTube-update de tv één keer herstarten** (houd de aan/uit-knop van de afstandsbediening ingedrukt tot hij opnieuw opstart). Tot dan draait de achtergrondservice van TizenTube nog de oude bestanden. Vergeet je het, dan zegt TizenTube het zelf op het startscherm.
- **Bugfix:** de Arn0-kaart zei "Update available · 0.6.12" terwijl 0.6.12 al geïnstalleerd was. Nu biedt een kaart alleen een hogere versie aan.
- **Volgorde:** werk eerst Vetro bij (*Software update*), druk daarna op de TizenTube-kaart op *Check for update* en *Update*, en herstart dan de tv.

## Nieuw in 0.7.16

- **Bugfix:** *Update* op de TizenTube-kaart (en op de Arn0-kaart) gaf "invalid command timeout" en deed niets. Werk eerst Vetro bij (*Software update*), druk daarna op de TizenTube-kaart opnieuw op *Update*.

## Nieuw in 0.7.15

- **TizenTube via Vetro.** In *System & maintenance* staat naast de Arn0-kaart nu een kaart *TizenTube update*. *Check for update* zoekt een nieuwe versie, *Update* laat Vetro de bestanden van TizenTube vervangen, *Go back to the previous files* zet ze terug. Je TizenTube-instellingen blijven behouden.
- **Wat er in deze TizenTube (2.5.0) gerepareerd is:**
  - De knoppen in de spelerbalk verdwijnen niet meer als je van Play naar rechts gaat (naar de reacties).
  - Na het aanzetten van de tv blijft TizenTube niet meer eindeloos laden met een foutmelding. Hij wacht nu op het netwerk en zegt op het scherm waarop hij wacht.
- **Eerst TizenTube installeren:** Vetro kan een app niet voor het eerst installeren, alleen bijwerken. Staat TizenTube(Old) al op je tv, dan werkt de kaart meteen. Zo niet, installeer dan eenmalig `TizenTubeOld-2.5.0-unsigned.wgt` uit deze release met Apps2Samsung (als eigen `.wgt`).
- Nog niet op een tv geprobeerd.

## Nieuw in 0.7.14

- **Arn0 opent nu ook als de tv terugkomt op een HDMI-bron.** Onder *Open at power-on* staat de nieuwe schakelaar *Also over an HDMI input*, standaard aan. Zet hem uit als een console die de tv zelf aanzet (HDMI-CEC) in beeld moet blijven.

## Nieuw in 0.7.13

- **De officiële Vetro 0.7.6 zit erin.** De launcher-pagina in het dashboard is vernieuwd en heeft nu vier tabbladen: *Row* (de rij zoals op de tv, met eigen tegels, eigen namen en plaatjes voor elke tegel, en iconen uit de Vetro-iconenbibliotheek), *All apps* (apps verbergen, winkel kiezen), *Control center* (nu tot 4 kaarten) en *Home and sources* (wat de Home-knop opent, bronnen, problemen oplossen). Verder: een klok boven de balk, de *Sources*-pagina kan uit, USB-sticks verschijnen bij Sources, Live TV en Samsung TV Plus via de tuner, teletekst wordt doorgegeven aan Samsung, *Double press* en *Hold* op de app-knoppen van de afstandsbediening, root-commando's komen ongewijzigd door, en het dashboard is zuiniger met geheugen en processor. De volledige lijst staat in de CHANGELOG.
- **Jouw aanpassingen blijven:** *Open at power-on* en *Arn0 in front when the TV goes off* staan boven de nieuwe launcher-tabbladen; het gegroepeerde dashboard kent de nieuwe launcher-instellingen (zoeken werkt ook voor *Clock*, *Sources page* enz.); updates via jouw GitHub en Arn0-updates werken zoals voorheen.
- **Weg:** de switch *HDMI sources on Home*. De HDMI-tegels van Samsung Home komen nu altijd mee (officiële wijziging).
- **Let op:** de officiële 0.7.6 vraagt één extra recht (`application.launch`) voor tv's waarop de Vetro-service niet wil starten (Q60A, Tizen 6.0). Een update vanuit Vetro voegt dat recht niet toe. Werkt Vetro bij jou al, dan hoef je niets te doen; alleen als het tv-scherm *Service: Not answering* blijft zeggen, installeer je deze `.wgt` één keer opnieuw met Apps2Samsung.

## Nieuw in 0.7.12

- **De officiële Vetro 0.7.5 zit erin** (met 0.7.4): o.a. *Names under icons* voor de launcher, *Do nothing* om een knop van de afstandsbediening uit te zetten, *Show hidden apps* bij snelkoppelingen, kleurknoppen, een betere root-route voor sommige tv's, en beveiligingsverbeteringen. Al jouw aanpassingen blijven: Open at power-on, het nieuwe dashboard, updates via jouw GitHub en Arn0-updates. De volledige lijst staat in de CHANGELOG.
- **Volgt de officiële Vetro voortaan automatisch.** Elke dag wordt gekeken of er een nieuwe officiële Vetro is; zo ja, dan wordt die samengevoegd, getest en als update gepubliceerd.

## Nieuw in 0.7.11

- **Arn0 opent ongeveer een seconde na het aanzetten.** Het launcher-proces op de tv ziet het ontwaken nu zelf en wacht niet meer op de root-toegang van Vetro. Vetro zet Arn0 daarna alleen nog terug als de tv-app of Samsung Home weer vooraan komt; een app die je zelf kiest blijft staan.

## Nieuw in 0.7.10

- **Bugfix:** Arn0 opende niet als hij bij het uitzetten op het scherm stond. De tv zegt dan na het aanzetten nog "Arn0 staat vooraan" terwijl er een zender te zien is.
- **Opnieuw proberen:** Arn0 wordt na het aanzetten tot drie keer geopend, 5 seconden na elkaar, als de tv de zender terugzet. Kies je zelf al een andere app, dan blijft die staan.

## Nieuw in 0.7.9

- **Bugfix voor tv's die in stand-by alles bevriezen.** Na het aanzetten opende Arn0 alleen als de tv langer dan 2 minuten uit was geweest. Nu werkt het ook na kort uit- en aanzetten.

## Nieuw in 0.7.8

- **Bugfix:** uit- en weer aanzetten binnen een minuut opende Arn0 niet. Dat is opgelost.
- **Nieuw op de kaart *Open at power-on*:** een lijstje *What Vetro saw*, met wat Vetro bij het uit- en aanzetten zag en deed.

## Nieuw in 0.7.7

**Arn0 zonder eerst een zender:**
- Vetro let tijdens stand-by elke 2 seconden op (was 10), zodat Arn0 sneller opent na het aanzetten.
- Nieuwe, experimentele switch *Arn0 in front when the TV goes off* onder *Open at power-on*: Arn0 wordt naar voren gehaald op het moment dat de tv in stand-by gaat, zodat de tv er meteen in terugkomt. Werkt alleen met de custom launcher. Of je tv dat toestaat, moet blijken.

## Nieuw in 0.7.5

**Arn0 updaten via deze repo.** In *System & maintenance → Updates and backup* staat een kaart *Arn0 Launcher*. *Check for update* zoekt een nieuwe versie, *Update* laat Vetro de bestanden van Arn0 vervangen, *Go back to the previous files* zet ze terug. Je Arn0-instellingen en `config.local.js` blijven behouden. Een update op deze manier is nog niet op een tv geprobeerd.

## Nieuw in 0.7.4

**Updates via deze repo.** *System & maintenance → Software update* haalt voortaan updates uit deze repo, ondertekend met een eigen sleutel. Heb je 0.7.4 al geïnstalleerd: gebruik *Check for update* om naar de nieuwste versie te gaan. Anders eenmalig installeren met Apps2Samsung; daarna update Vetro zichzelf.

**Open at power-on** (*Launcher & Home → Launcher*, standaard uit):
- Opent Arn0 (of de Vetro launcher) één keer als de tv aangaat, ook als de tv terugkomt in een app zoals TizenTube.
- Niet als de screensaver aan staat, en niet op een HDMI-ingang. Een console of settopbox kan de tv via HDMI-CEC aanzetten, en dat valt niet te onderscheiden.
- Stand-by wordt nu ook herkend aan de stroomstand van de tv. 2021-tv's zitten er ook bij.
- De kaart laat zien wanneer de laatste keer ontwaken uit stand-by gezien is.

**Dashboard in negen groepen**, met *Find a setting*.

**Arn0: Rename en Original name** in *Settings → Apps on Home*.

## Installeren

1. **Backup van Vetro:** *Settings file → Save settings*.
2. **Host PC IP:** zet *Host PC IP* (op de tv: Apps → 12345) op het IP van de computer of telefoon met Apps2Samsung, en herstart de tv.
3. **Vetro installeren:** installeer `vetro-custom-<versie>-unsigned.wgt` met Apps2Samsung, als eigen `.wgt` over de bestaande Vetro heen. Je instellingen blijven bewaard.
4. **Arn0** (alleen voor het originele Arn0): noteer of exporteer eerst je instellingen, installeer daarna `arn0-launcher-rename-0.6.13-unsigned.wgt` over je bestaande Arn0 heen.
5. **Root terugzetten:** open Vetro één keer. Zet daarna *Host PC IP* terug op `127.0.0.1` en herstart de tv.

## Let op

- **Niet-ondertekend pakket:** of Apps2Samsung een niet-ondertekend Vetro-pakket met root-integratie zonder problemen installeert, is niet geprobeerd.
- **Officiële Vetro-versie:** installeer je die later via de catalogus, dan heeft hij de sleutel van de officiële maker en haalt hij geen updates meer uit deze repo.
