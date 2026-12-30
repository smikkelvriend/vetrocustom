/*
 * The launcher's own texts in English or Dutch. The English text is the key, so a text without a translation (the Lab's
 * tests, a name you typed) shows as it is. Loaded after prefs.js and before everything that shows text.
 */
(function () {
    'use strict';

    var LANGUAGES = [
        { key: 'en', label: 'English', date: 'en-GB' },
        { key: 'nl', label: 'Nederlands', date: 'nl-NL' }
    ];

    var NL = {
        // Home and All apps
        'Apps': 'Apps', 'Consoles': 'Consoles', 'All apps': 'Alle apps', '{0} apps': '{0} apps', 'Home': 'Home', 'Settings': 'Instellingen',
        'Could not open {0}: {1}': 'Kan {0} niet openen: {1}', 'Switching to {0}…': 'Overschakelen naar {0}…',
        'Could not switch to {0}: {1}': 'Kan niet naar {0} overschakelen: {1}', 'Could not list apps: {0}': 'Kan de apps niet ophalen: {0}',
        // Remote hints and buttons
        'Back': 'Terug', 'Open': 'Openen', 'Select': 'Kiezen', 'Close': 'Sluiten', 'Change': 'Wijzigen', 'Run': 'Uitvoeren', 'Save': 'Opslaan',
        'Cancel': 'Annuleren', 'Options': 'Opties', 'Switch column': 'Andere kolom', 'Reorder': 'Verplaatsen', 'Drop here': 'Hier neerzetten',
        'Add to Home': 'Op Home zetten', 'Select / Preview': 'Kiezen / beluisteren',
        // Settings
        'On': 'Aan', 'Off': 'Uit', 'Show': 'Tonen', 'Hide': 'Verbergen', 'Always': 'Altijd', 'Never': 'Nooit', 'Try it': 'Proberen', 'Remove': 'Verwijderen',
        'Background': 'Achtergrond', 'Apps on Home': 'Apps op Home', '{0} on Home': '{0} op Home', 'Appearance': 'Weergave', 'Navigation sound': 'Navigatiegeluid',
        'Screen saver': 'Schermbeveiliging', 'Smart Hub and TV settings': 'Smart Hub en tv-instellingen', 'Advanced': 'Geavanceerd', 'Refresh, reset, Lab': 'Vernieuwen, resetten, Lab',
        // Sleep timer and picture mode of the TV
        'And picture mode': 'En beeldmodus', 'Sleep timer': 'Slaaptimer', 'Picture mode': 'Beeldmodus',
        '{0} min': '{0} min', 'TV off in {0} min': 'Tv uit over {0} min', 'Sleep timer off': 'Slaaptimer uit', 'Not available': 'Niet beschikbaar',
        'Close apps': 'Apps afsluiten', 'Close which app?': 'Welke app afsluiten?', 'Closing {0}…': '{0} afsluiten…', '{0} is closed': '{0} is afgesloten',
        'Not available on this TV now': 'Nu niet beschikbaar op deze tv', 'Asking the TV…': 'Tv uitlezen…', 'The TV could not be asked': 'De tv is niet uit te lezen',
        'The TV did not accept this': 'De tv heeft dit niet overgenomen',
        'Dynamic': 'Dynamisch', 'Entertain': 'Entertainment', 'Standard': 'Standaard', 'Eco': 'Eco', 'Natural': 'Natuurlijk', 'Movie': 'Film', 'Calibrated Night': 'Gekalibreerd nacht',
        'Calibrated Day': 'Gekalibreerd dag', 'Adaptive Picture': 'Adaptief beeld', 'Filmmaker Mode': 'Filmmaker Mode',
        // Background
        'Wallpaper': 'Achtergrond', 'Change every': 'Wisselen', 'Photo': 'Foto', 'Rotate': 'Afwisselen',
        'Each time Home opens': 'Elke keer dat Home opent', '1 hour': '1 uur', '2 hours': '2 uur', 'Daily': 'Dagelijks',
        'Coast village': 'Kustdorp', 'Snowy valley': 'Besneeuwd dal', 'Forest path': 'Bospad', 'Aurora': 'Noorderlicht', 'Night sky': 'Sterrenhemel',
        'Earth at night': 'Aarde bij nacht', 'Milky Way': 'Melkweg', 'Kyoto': 'Kyoto', 'Golden hills': 'Gouden heuvels', 'Waterfall': 'Waterval',
        // Appearance
        'Language': 'Taal', 'Clock': 'Klok', '24-hour': '24 uur', '12-hour': '12 uur', 'Date': 'Datum', 'Date language': 'Taal van de datum', 'Font': 'Lettertype',
        'App names': 'App-namen', 'When selected': 'Bij selectie',
        // Sound and screen saver
        'Sound': 'Geluid', 'Style': 'Stijl', 'Soft': 'Zacht', 'Warm': 'Warm', 'Bright': 'Helder', 'Custom': 'Eigen', 'Preview selected sound': 'Gekozen geluid beluisteren',
        'After {0}': 'Na {0}', 'Start after': 'Starten na', 'Change photo every': 'Andere foto na', 'Go dark after': 'Scherm zwart na', 'Show it now': 'Nu tonen',
        // Apps on Home
        'Add apps': 'Apps toevoegen', 'On Home': 'Op Home', 'Added {0} to Home': '{0} staat nu op Home', 'Rename': 'Naam wijzigen', 'Original name': 'Oorspronkelijke naam',
        'Move': 'Verplaatsen', 'Remove from Home': 'Van Home halen', 'Home needs at least one app': 'Er moet minstens één app op Home staan',
        'Renamed to {0}': 'Heet nu {0}', 'Back to {0}': 'Heet weer {0}', 'Name': 'Naam',
        // Weather
        'Weather': 'Weer', 'Place': 'Plaats', 'Not chosen': 'Niet gekozen', 'Looking for {0}…': '{0} wordt gezocht…', '{0} was not found': '{0} is niet gevonden',
        'The weather service does not answer': 'De weerdienst antwoordt niet', 'Which place?': 'Welke plaats?', 'Temperature': 'Temperatuur', 'Remove place': 'Plaats verwijderen', 'Set in config.js': 'Ingesteld in config.js',
        'Own photo {0}': 'Eigen foto {0}', 'Photos': 'Foto’s', 'All': 'Alle', 'Only your own': 'Alleen eigen foto’s',
        'Hold OK': 'OK vasthouden', '{0} is no longer on Home': '{0} staat niet meer op Home', 'Change consoles': 'Consoles wijzigen',
        '{0} min left': 'nog {0} min',
        // Updates
        'Updates': 'Updates', 'Vetro, Arn0 and TizenTube': 'Vetro, Arn0 en TizenTube', 'Tell me about updates': 'Melding bij updates', 'On, looks once a day': 'Aan, kijkt één keer per dag',
        'Looking for updates…': 'Zoeken naar updates…', 'Could not check: {0}': 'Controleren lukte niet: {0}', 'Everything is up to date': 'Alles is bijgewerkt', 'Update: {0}': 'Bijwerken: {0}',
        'Update now': 'Nu bijwerken', 'Updating…': 'Bezig met bijwerken…', 'Updating {0}…': '{0} wordt bijgewerkt…', 'Updating… Arn0 may close and open again': 'Bezig met bijwerken… Arn0 kan even sluiten en weer openen',
        'Not updated: {0}': 'Niet bijgewerkt: {0}', 'Vetro is still {0}': 'Vetro is nog steeds {0}',
        'The update did not work: {0}': 'Het bijwerken lukte niet: {0}', 'Updated. Restart the TV when it suits you': 'Bijgewerkt. Herstart de tv wanneer het uitkomt',
        'Update ready: {0}. See Settings, Advanced': 'Update klaar: {0}. Zie Instellingen, Geavanceerd', 'Ready: {0}': 'Klaar: {0}',
        // Consoles
        'None': 'Geen', 'TV input': 'Tv-ingang', 'Game Mode works': 'spelmodus werkt', 'Inside the launcher': 'In de launcher', 'Back returns here': 'Terug brengt je hier',
        'Hidden': 'Verborgen', '+ Add a console': '+ Console toevoegen', 'HDMI port': 'HDMI-poort', 'connected': 'aangesloten', 'Logo': 'Logo', 'Opens': 'Opent via',
        'Show on Home': 'Op Home tonen', 'Hide from Home': 'Op Home verbergen', 'Move earlier': 'Naar voren', 'Move later': 'Naar achteren', 'Remove {0}?': '{0} verwijderen?',
        // Advanced
        'Refresh app list': 'Lijst met apps vernieuwen', 'After installing or removing apps': 'Na het installeren of verwijderen van apps',
        'Refreshing the app list…': 'De lijst met apps wordt vernieuwd…', 'App list refreshed': 'De lijst met apps is vernieuwd',
        'The app list could not be refreshed': 'De lijst met apps kon niet worden vernieuwd',
        'Export settings': 'Instellingen exporteren', 'Sends them to the Mac log': 'Naar het logboek op de Mac', 'Settings sent to the Mac log': 'Instellingen naar het logboek op de Mac gestuurd',
        'Reset all settings': 'Alle instellingen resetten', 'Back to the defaults': 'Terug naar de standaard', 'Reset all settings?': 'Alle instellingen resetten?', 'Reset': 'Resetten',
        'Restore settings': 'Instellingen terugzetten', 'Restore settings?': 'Instellingen terugzetten?', 'Restore': 'Terugzetten',
        'Copy at Vetro from {0}': 'Kopie bij Vetro van {0}', 'Vetro has no copy yet': 'Vetro heeft nog geen kopie', 'Vetro does not answer': 'Vetro antwoordt niet',
        'Your settings are back': 'Je instellingen zijn terug', 'Changed from the dashboard': 'Aangepast via het dashboard',
        'Lab': 'Lab', 'Developer tests': 'Tests voor ontwikkelaars', 'Samsung Home': 'Samsung Home',
        // Hidden game
        'CAMILLE: THE RUNAWAY BRIDE': 'CAMILLE: DE BRUID OP DE VLUCHT', 'Getting the game ready…': 'Het spel wordt klaargezet…', 'A ONE-PLAYER WEDDING ESCAPE': 'EEN BRUILOFTSVLUCHT VOOR ÉÉN SPELER',
        'Help Camille make her getaway': 'Help Camille ontsnappen', 'OK / Up: jump     Down: duck': 'OK / omhoog: springen     Omlaag: bukken', 'OK  Start': 'OK  Starten',
        'The game photos could not be loaded.': 'De foto\'s van het spel kunnen niet worden geladen.', 'Press Back to return Home.': 'Druk op Terug om naar Home te gaan.',
        'Arnaud caught Camille.': 'Arnaud heeft Camille te pakken.', 'Distance': 'Afstand', 'OK  Try again': 'OK  Opnieuw', 'Jump': 'Springen', 'Duck': 'Bukken',
        'OK / Up': 'OK / omhoog', 'Down': 'Omlaag'
    };

    function find(key) {
        return LANGUAGES.find(function (l) { return l.key === key; });
    }

    // Only the first time: the TV's own language. After that it is a setting like any other.
    function choose(key) {
        var p = Prefs.get().appearance;
        var next = find(key) || LANGUAGES[0];
        // The date follows, unless it was set to a language that is not one of the launcher's.
        if (LANGUAGES.some(function (l) { return l.date === p.locale; })) p.locale = next.date;
        p.language = next.key;
        Prefs.save();
    }

    var saved = Prefs.get().appearance.language;
    if (!find(saved) && /^nl\b/i.test(navigator.language || '')) choose('nl');
    var current = (find(Prefs.get().appearance.language) || LANGUAGES[0]).key;

    // T('Added {0} to Home', name)
    function T(text) {
        var args = arguments;
        var out = current === 'nl' && Object.prototype.hasOwnProperty.call(NL, text) ? NL[text] : text;
        return args.length < 2 ? out : out.replace(/\{(\d)\}/g, function (m, n) { return args[+n + 1]; });
    }

    // The titles that are in index.html itself.
    if (current !== 'en') {
        document.documentElement.lang = current;
        Array.prototype.forEach.call(document.querySelectorAll('h1, h2, .dialog-title'), function (e) {
            if (e.textContent) e.textContent = T(e.textContent);
        });
    }

    window.T = T;
    window.I18n = { LANGUAGES: LANGUAGES, NL: NL, language: function () { return current; }, choose: choose };
})();
