/*
 * A copy of the launcher's settings at Vetro, on this TV (http://127.0.0.1:8099/arn0-settings, app/service/app-settings.js).
 * The launcher's own storage is gone when the app is removed; after a new installation the copy comes back by itself.
 * The dashboard can change the Home row and the consoles in that copy: the launcher takes that over when it comes on screen.
 * Without Vetro nothing happens: every request just fails quietly.
 */
(function () {
    'use strict';

    var URL = 'http://127.0.0.1:8099/arn0-settings';
    var SEEN_KEY = 'arn0.backup.at';        // the last copy this launcher wrote or took over
    var NOTE_KEY = 'arn0.backup.note';      // a toast for after the reload
    var RETRY_MS = [0, 4000, 15000, 40000, 60000, 120000];   // after a cold start Vetro can be up 100 s later (measured on a QE43Q7F)
    var SEND_AFTER_MS = 3000;

    var state = 'unknown';                  // 'unknown' | 'none' | 'saved' | 'away'
    var savedAt = 0;
    var started = false;
    var sent = '';                          // what the copy holds, as text
    var last = '';                          // the settings at the last look, as text
    var touched = false;                    // the owner changed something since the start
    var timer = null;
    var base = null;                        // the settings as Vetro and this launcher last agreed on them
    var unsent = false;                     // Vetro did not answer when they were sent
    var lookedAt = 0;
    var LOOK_MS = 5000;                     // a look this recent is not repeated before sending
    var recent = [];                        // videos TizenTube was not finished with, newest first

    function get(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    function put(key, value) {
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        } catch (e) {
            // Storage full: only the copy's bookkeeping is lost.
        }
    }

    function request(method, body, done) {
        var xhr = new XMLHttpRequest();
        xhr.open(method, URL);
        xhr.timeout = 5000;
        xhr.onload = function () {
            var answer = null;
            try { answer = xhr.status === 200 ? JSON.parse(xhr.responseText) : null; } catch (e) { answer = null; }
            done(answer && answer.ok ? answer : null);
        };
        xhr.onerror = xhr.ontimeout = function () { done(null); };
        if (body) xhr.setRequestHeader('Content-Type', 'application/json');
        try { xhr.send(body ? JSON.stringify(body) : null); } catch (e) { done(null); }
    }

    // The photo a changing wallpaper is at now is no setting: it would send a new copy every quarter of an hour.
    function snapshot() {
        var copy = JSON.parse(JSON.stringify(Prefs.get()));
        delete copy.wallpaper.lastChange;
        if (copy.wallpaper.mode === 'rotate') delete copy.wallpaper.photo;
        return copy;
    }

    // The same settings give the same text, whatever the order of the fields; "not set" is left out, as in the copy.
    function textOf(value) {
        if (Array.isArray(value)) return '[' + value.map(textOf).join() + ']';
        if (!value || typeof value !== 'object') return JSON.stringify(value);
        return '{' + Object.keys(value).sort().filter(function (k) { return value[k] !== null && value[k] !== undefined; })
            .map(function (k) { return JSON.stringify(k) + ':' + textOf(value[k]); }).join() + '}';
    }

    function note(answer) {
        if (answer) lookedAt = Date.now();
        if (answer && Array.isArray(answer.photos)) Wallpaper.setOwn(answer.photos);
        if (answer && Array.isArray(answer.recent)) recent = answer.recent;
        state = answer ? (answer.saved ? 'saved' : 'none') : 'away';
        if (answer && answer.saved) {
            savedAt = answer.at;
            sent = textOf(answer.prefs);
        }
    }

    function send() {
        timer = null;
        var prefs = snapshot();
        var text = textOf(prefs);
        if (text === sent) return;
        // Someone may have changed the Home row in the dashboard in the meantime: sending over it would throw that away.
        if (!lookedAt || Math.abs(Date.now() - lookedAt) > LOOK_MS) {
            request('GET', null, function (copy) {
                note(copy);
                if (!copy) unsent = true;
                else if (!fromDashboard(copy)) post(snapshot());
                else if (canReload()) takeOver(copy);
                else {                      // in Settings: later, back on Home
                    lookedAt = 0;
                    sendSoon();
                }
            });
            return;
        }
        post(prefs);
    }

    function post(prefs) {
        var text = textOf(prefs);
        request('POST', { prefs: prefs, shown: Home.shown() }, function (answer) {
            note(answer);
            unsent = !answer;
            if (!answer) return;
            base = prefs;
            sent = text;                    // also when Vetro left something out: not again and again
            put(SEEN_KEY, String(answer.at));
            put(Prefs.RESET_KEY, null);
        });
    }

    function sendSoon() {
        clearTimeout(timer);
        timer = setTimeout(send, SEND_AFTER_MS);
    }

    function restore(copy, text) {
        if (!Prefs.replace(copy.prefs)) return;
        put(SEEN_KEY, String(copy.at));
        put(Prefs.RESET_KEY, null);
        put(NOTE_KEY, text || 'Your settings are back');
        location.reload();
    }

    // A change made in the dashboard that this launcher has not taken over yet.
    function fromDashboard(copy) {
        return copy && copy.saved && copy.by === 'dashboard' && String(copy.at) !== get(SEEN_KEY);
    }

    // The dashboard's settings, with what was changed here since the two last agreed on top.
    function takeOver(copy) {
        var mine = snapshot();
        var prefs = JSON.parse(JSON.stringify(copy.prefs));
        Object.keys(mine).forEach(function (group) {
            if (textOf(mine[group]) !== textOf(base[group])) prefs[group] = mine[group];
        });
        restore({ prefs: prefs, at: copy.at }, 'Changed from the dashboard');
    }

    // Not while something is being edited or the screen saver is up: the reload would end that.
    function canReload() {
        return !document.hidden && UI.isVisible('home') && !Home.isMoving() && !Screensaver.isOpen();
    }

    function check(attempt) {
        request('GET', null, function (copy) {
            note(copy);
            if (!copy) {
                if (attempt + 1 < RETRY_MS.length) setTimeout(function () { check(attempt + 1); }, RETRY_MS[attempt + 1]);
                return;
            }
            var reset = get(Prefs.RESET_KEY) !== null;
            if (!touched && !reset && copy.saved && Prefs.firstRun) return restore(copy);
            if (!touched && fromDashboard(copy)) return restore(copy, 'Changed from the dashboard');
            // After a reset the old copy stays until something is set again, so a reset by mistake can be undone.
            if (touched || !reset) sendSoon();
        });
    }

    // Home is on screen, again or still (home.js asks every ten seconds): what the dashboard changed shows at once.
    function onShow() {
        if (timer || !canReload()) return;
        request('GET', null, function (copy) {
            if (!copy) return;
            note(copy);
            if (timer || !canReload()) return;
            if (fromDashboard(copy)) takeOver(copy);
            else if (unsent) sendSoon();
        });
    }

    function start() {
        if (window.__TIZEN_MOCK__ && !window.__BACKUP_TEST__) return;   // the browser preview has no Vetro
        var text = get(NOTE_KEY);
        if (text) {
            put(NOTE_KEY, null);
            UI.toast(T(text));
        }
        base = snapshot();
        last = textOf(base);
        started = true;
        Prefs.onSave(function () {
            var now = textOf(snapshot());
            if (now === last) return;
            last = now;
            touched = true;
            sendSoon();
        });
        document.addEventListener('visibilitychange', onShow);
        check(0);
    }

    function describe() {
        if (state === 'saved') {
            var locale = Prefs.get().appearance.locale;
            var when = new Date(savedAt);
            return T('Copy at Vetro from {0}', when.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) + ' ' +
                ('0' + when.getHours()).slice(-2) + ':' + ('0' + when.getMinutes()).slice(-2));
        }
        return T(state === 'none' ? 'Vetro has no copy yet' : 'Vetro does not answer');
    }

    window.Backup = {
        start: start,
        refresh: function () { if (started) onShow(); },
        describe: describe,
        recent: function () { return recent; },
        look: function (done) {
            request('GET', null, function (copy) {
                note(copy);
                done(copy && copy.saved ? copy : null);
            });
        },
        restore: restore
    };
})();
