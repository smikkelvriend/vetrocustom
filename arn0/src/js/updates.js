/*
 * Updates of Vetro, Arn0 and TizenTube with the remote: Settings → Advanced → Updates. Vetro does the work and only installs signed
 * updates (app/service/app-update.js); this asks and shows. "Tell me about updates" looks once a day by itself and is off until
 * chosen, because looking asks GitHub.
 */
(function () {
    'use strict';

    var URL = 'http://127.0.0.1:8099/updates';
    var AT_KEY = 'arn0.updates.at';         // when it last looked by itself
    var TOLD_KEY = 'arn0.updates.told';     // the versions the toast was about
    var WANT_KEY = 'arn0.updates.want';     // the Vetro being installed: Arn0 itself may be closed and opened halfway
    var DAY_MS = 24 * 60 * 60 * 1000;
    var POLL_MS = 2500;
    var WAIT_MAX = 130;                     // five and a half minutes: Vetro puts its old version back after four

    var found = [];                         // the parts with a newer version
    var busy = false;
    var listeners = [];

    function request(body, timeout, done) {
        var xhr = new XMLHttpRequest();
        xhr.open(body ? 'POST' : 'GET', URL);
        xhr.timeout = timeout;
        xhr.onload = function () {
            var answer = null;
            try { answer = JSON.parse(xhr.responseText); } catch (e) { answer = null; }
            done(answer && Array.isArray(answer.parts) ? answer : null, answer && answer.error);
        };
        xhr.onerror = xhr.ontimeout = function () { done(null); };
        if (body) xhr.setRequestHeader('Content-Type', 'application/json');
        try { xhr.send(body ? JSON.stringify(body) : null); } catch (e) { done(null); }
    }

    function names(parts) {
        return parts.map(function (p) { return p.name + (p.version ? ' ' + p.version : ''); }).join(', ');
    }

    function withState(answer, state) {
        return answer.parts.filter(function (p) { return p.state === state; });
    }

    function note(answer) {
        found = withState(answer, 'newer');
        listeners.forEach(function (fn) { fn(); });
    }

    function look() {
        if (busy) return UI.toast(T('Updating…'));
        UI.toast(T('Looking for updates…'));
        request({ action: 'check', fresh: true }, 40000, function (answer) {
            if (!answer) return UI.toast(T('Vetro does not answer'));
            note(answer);
            var failed = withState(answer, 'failed');
            if (!found.length) {
                return UI.toast(failed.length ? T('Could not check: {0}', names(failed) + ' (' + failed[0].error + ')') : T('Everything is up to date'));
            }
            if (!UI.isVisible('advanced')) return;      // went elsewhere in the meantime
            UI.menu(T('Update: {0}', names(found)), [
                { label: T('Update now'), run: install },
                { label: T('Cancel') }
            ]);
        });
    }

    function install() {
        busy = true;
        var vetro = found.filter(function (p) { return p.id === 'vetro'; })[0];
        if (vetro) localStorage.setItem(WANT_KEY, vetro.version);
        UI.toast(T('Updating… Arn0 may close and open again'));
        request({ action: 'apply' }, 20000, function (answer, error) {
            if (!answer) return end(T('The update did not work: {0}', error || T('Vetro does not answer')));
            follow(0);
        });
    }

    // Vetro goes last and restarts itself. It then knows nothing of the parts any more, so its version says whether it worked: the
    // new one, or after a few minutes still (or again) the old one.
    function follow(waited) {
        setTimeout(function () {
            request(null, 5000, function (answer) {
                if (answer && answer.running) {
                    var now = withState(answer, 'busy')[0];
                    if (now) UI.toast(T('Updating {0}…', now.name));
                    return follow(0);
                }
                var failed = answer ? withState(answer, 'failed')[0] : null;
                if (failed) return end(T('The update did not work: {0}', failed.name + ', ' + failed.error), answer);
                var want = localStorage.getItem(WANT_KEY);
                if (answer && (!want || answer.version === want)) return confirm();
                if (waited < WAIT_MAX) return follow(waited + 1);
                end(answer ? T('The update did not work: {0}', T('Vetro is still {0}', answer.version)) : T('Vetro does not answer'), answer);
            });
        }, POLL_MS);
    }

    // After its restart Vetro no longer knows that an app failed before it, so look once more what is still old.
    function confirm() {
        request({ action: 'check', fresh: true }, 40000, function (answer) {
            var left = answer ? withState(answer, 'newer') : [];
            end(left.length ? T('Not updated: {0}', names(left)) : T('Updated. Restart the TV when it suits you'), answer);
        });
    }

    function end(text, answer) {
        busy = false;
        localStorage.removeItem(WANT_KEY);
        if (answer) note(answer);
        UI.toast(text);
    }

    // Once a day, when Home comes on screen.
    function daily() {
        if (busy || document.hidden || !Prefs.get().updates.notify) return;
        var last = Number(localStorage.getItem(AT_KEY)) || 0;
        var age = Date.now() - last;
        if (last && age >= 0 && age < DAY_MS) return;
        localStorage.setItem(AT_KEY, String(Date.now()));
        request({ action: 'check' }, 40000, function (answer) {
            if (!answer) return localStorage.removeItem(AT_KEY);
            note(answer);
            var text = names(found);
            if (!found.length || !UI.isVisible('home') || text === localStorage.getItem(TOLD_KEY)) return;
            localStorage.setItem(TOLD_KEY, text);
            UI.toast(T('Update ready: {0}. See Settings, Advanced', text));
        });
    }

    function start() {
        if (window.__TIZEN_MOCK__ && !window.__BACKUP_TEST__) return;   // the browser preview has no Vetro
        // Arn0 was closed and opened again halfway: say how it goes. Asks nothing of the internet.
        request(null, 5000, function (answer) {
            if (!answer && !localStorage.getItem(WANT_KEY)) return;
            if (answer) note(answer);
            if (answer && !answer.running && !localStorage.getItem(WANT_KEY)) return;
            busy = true;
            follow(0);
        });
        document.addEventListener('visibilitychange', daily);
        setTimeout(daily, 180000);          // after a cold start Vetro can be up 100 s later than Arn0
    }

    window.Updates = {
        start: start,
        look: look,
        daily: daily,
        any: function () { return found.length > 0; },
        describe: function () { return busy ? T('Updating…') : found.length ? T('Ready: {0}', names(found)) : T('Vetro, Arn0 and TizenTube'); },
        onChange: function (fn) { listeners.push(fn); }
    };
})();
