/*
 * User settings, stored on the TV (localStorage). js/config.js only provides the defaults.
 * They survive restarts and in-place updates, but not an uninstall.
 */
(function () {
    'use strict';

    var KEY = 'arn0.prefs.v1';
    var LEGACY_WALLPAPER_KEY = 'arn0.wallpaper';
    var RESET_KEY = 'arn0.reset';       // set by Reset all settings: the copy at Vetro must not undo it (backup.js)

    function defaults() {
        var cfg = window.LAUNCHER_CONFIG || {};
        var theme = cfg.theme || {};
        return {
            sound: {
                enabled: cfg.sound ? cfg.sound.enabled !== false : true,
                preset: cfg.sound && cfg.sound.preset || 'soft'
            },
            wallpaper: {
                mode: theme.wallpaper ? 'photo' : 'off',   // 'off' | 'photo' | 'rotate'
                photo: theme.wallpaper || 'forest',
                source: 'all',          // what Rotate goes through: 'all' | 'own' (the photos added in Vetro's dashboard)
                interval: '15m',        // see Wallpaper.INTERVALS
                lastChange: 0
            },
            screensaver: {
                enabled: true,
                delay: '5m',            // see Screensaver.DELAYS
                photoEvery: '75s',      // see Screensaver.PHOTO_EVERY
                dark: '1h'              // see Screensaver.DARK_AFTER
            },
            appearance: {
                clock: '24h',           // '24h' | '12h'
                showDate: true,
                language: null,         // see I18n.LANGUAGES; null = the TV's own language
                locale: cfg.locale || 'en-GB',
                font: 'manrope',        // see Appearance.FONTS
                names: 'always'         // app names under tiles: 'always' | 'focused' | 'never'
            },
            weather: {
                place: null,            // name of the place chosen in Settings; null = config.js weather
                latitude: null,
                longitude: null,
                unit: cfg.weather && cfg.weather.unit || 'celsius',
                home: true              // also next to the date on Home
            },
            updates: { notify: false },  // look for updates once a day
            home: null,                 // [{ id, label, brand }] once edited; null = config.js apps
            inputs: null                // [{ hdmi, label, brand, method, hidden }] once edited; null = config.js
        };
    }

    function merge(target, saved) {
        if (!saved) return;
        Object.keys(target).forEach(function (k) {
            if (saved[k] !== undefined) target[k] = saved[k];
        });
    }

    function load() {
        var prefs = defaults();
        try {
            var saved = JSON.parse(localStorage.getItem(KEY));
            if (saved) {
                merge(prefs.sound, saved.sound);
                merge(prefs.wallpaper, saved.wallpaper);
                merge(prefs.screensaver, saved.screensaver);
                merge(prefs.appearance, saved.appearance);
                merge(prefs.weather, saved.weather);
                merge(prefs.updates, saved.updates);
                if (Array.isArray(saved.home) && saved.home.length) prefs.home = saved.home;
                if (Array.isArray(saved.inputs)) prefs.inputs = saved.inputs;
            } else {
                var legacy = localStorage.getItem(LEGACY_WALLPAPER_KEY);
                if (legacy) prefs.wallpaper.photo = legacy;
            }
        } catch (e) {
            // Unreadable storage: run with defaults.
        }
        // "Midnight" used to be a photo; it is now what Off shows.
        if (prefs.wallpaper.photo === 'midnight') {
            if (prefs.wallpaper.mode === 'photo') prefs.wallpaper.mode = 'off';
            prefs.wallpaper.photo = 'forest';
        }
        return prefs;
    }

    function stored(key) {
        try { return localStorage.getItem(key) !== null; } catch (e) { return true; }
    }

    var firstRun = !stored(KEY) && !stored(LEGACY_WALLPAPER_KEY);
    var prefs = load();
    var onSave = null;

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(prefs));
            if (onSave) onSave();
            return true;
        } catch (e) {
            DevLog.log('Could not save settings: ' + DevLog.errorText(e));
            return false;
        }
    }

    function reset() {
        try {
            localStorage.removeItem(KEY);
            localStorage.removeItem(LEGACY_WALLPAPER_KEY);
            localStorage.setItem(RESET_KEY, '1');
        } catch (e) {
            // Nothing stored, nothing to clear.
        }
        prefs = defaults();
    }

    // Settings from the copy at Vetro (backup.js). load() reads them like saved ones; the page has to load again to show them.
    function replace(saved) {
        try {
            localStorage.setItem(KEY, JSON.stringify(saved));
            return true;
        } catch (e) {
            return false;
        }
    }

    window.Prefs = {
        firstRun: firstRun,             // nothing was saved on this TV yet when the launcher started
        RESET_KEY: RESET_KEY,
        onSave: function (fn) { onSave = fn; },
        replace: replace,
        get: function () { return prefs; },
        save: save,
        reset: reset
    };
})();
