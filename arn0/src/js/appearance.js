/* Clock, date and font settings (Prefs.appearance). */
(function () {
    'use strict';

    var FONTS = [
        { key: 'manrope', label: 'Manrope', family: '"Manrope"' },
        { key: 'inter', label: 'Inter', family: '"Inter"' },
        { key: 'outfit', label: 'Outfit', family: '"Outfit"' },
        { key: 'dm-sans', label: 'DM Sans', family: '"DM Sans"' }
    ];

    var LOCALES = [
        { key: 'en-GB', label: 'English' },
        { key: 'nl-NL', label: 'Nederlands' },
        { key: 'es-ES', label: 'Español' },
        { key: 'fr-FR', label: 'Français' }
    ];

    var FALLBACK = ', "SamsungOne", "Helvetica Neue", Arial, sans-serif';

    function prefs() { return Prefs.get().appearance; }

    function font(key) {
        return FONTS.find(function (f) { return f.key === key; }) || FONTS[0];
    }

    function pad(n) { return String(n).padStart(2, '0'); }

    // Returns { time: '16:05', suffix: '' } or { time: '4:05', suffix: 'PM' }.
    function time(d) {
        if (prefs().clock === '12h') {
            var h = d.getHours() % 12 || 12;
            return { time: h + ':' + pad(d.getMinutes()), suffix: d.getHours() < 12 ? 'AM' : 'PM' };
        }
        return { time: pad(d.getHours()) + ':' + pad(d.getMinutes()), suffix: '' };
    }

    // Written out here: the TV's own formatter took most of the time Arn0 needed to draw its first screen, for one line of text.
    var DAYS = {
        'en-GB': 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday',
        'nl-NL': 'Zondag Maandag Dinsdag Woensdag Donderdag Vrijdag Zaterdag',
        'es-ES': 'Domingo Lunes Martes Miércoles Jueves Viernes Sábado',
        'fr-FR': 'Dimanche Lundi Mardi Mercredi Jeudi Vendredi Samedi'
    };
    var MONTHS = {
        'en-GB': 'January February March April May June July August September October November December',
        'nl-NL': 'januari februari maart april mei juni juli augustus september oktober november december',
        'es-ES': 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre',
        'fr-FR': 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'
    };

    function date(d) {
        var locale = DAYS[prefs().locale] ? prefs().locale : 'en-GB';
        var spanish = locale === 'es-ES';
        return DAYS[locale].split(' ')[d.getDay()] + (spanish ? ', ' : ' ') + d.getDate() + (spanish ? ' de ' : ' ') +
            MONTHS[locale].split(' ')[d.getMonth()];
    }

    function apply() {
        var p = prefs();
        document.documentElement.style.setProperty('--font', font(p.font).family + FALLBACK);
        var home = document.getElementById('home');
        home.classList.toggle('names-focused', p.names === 'focused');
        home.classList.toggle('names-never', p.names === 'never');
        home.classList.toggle('no-date', !p.showDate);
    }

    window.Appearance = {
        FONTS: FONTS,
        LOCALES: LOCALES,
        font: font,
        time: time,
        date: date,
        apply: apply
    };
})();
