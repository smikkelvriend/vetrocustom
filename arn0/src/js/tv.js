/*
 * The TV's own sleep timer and picture mode, and closing apps, without leaving Arn0: hold OK on the gear, or Settings. Vetro reads and sets them
 * (app/service/app-settings.js, TvChoices); without Vetro there is only a message.
 */
(function () {
    'use strict';

    var URL = 'http://127.0.0.1:8099/arn0-tv';
    var asking = false;

    function request(body, done) {
        if (asking) return;
        asking = true;
        var xhr = new XMLHttpRequest();
        var finish = function (answer, error) { asking = false; done(answer, error); };
        xhr.open(body ? 'POST' : 'GET', URL);
        xhr.timeout = 40000;
        xhr.onload = function () {
            var answer = null;
            try { answer = JSON.parse(xhr.responseText); } catch (e) { answer = null; }
            finish(answer && answer.ok ? answer : null, answer && answer.error);
        };
        xhr.onerror = xhr.ontimeout = function () { finish(null); };
        if (body) xhr.setRequestHeader('Content-Type', 'application/json');
        try { xhr.send(body ? JSON.stringify(body) : null); } catch (e) { finish(null); }
    }

    function minutes(n) { return n ? T('{0} min', n) : T('Off'); }

    function sleepText(tv) {
        if (!tv.sleep) return T('Not available');
        return tv.sleep.left ? T('TV off in {0} min', tv.sleep.left) : minutes(tv.sleep.minutes);
    }

    function pictureText(tv) {
        var on = tv.picture.filter(function (m) { return m.on; })[0];
        return on ? T(on.name) : '';
    }

    function set(change, text) {
        request(change, function (tv, error) {
            if (!tv) DevLog.log('TV setting failed: ' + error);
            UI.toast(tv ? text : T('The TV did not accept this'));
        });
    }

    function sleepMenu(tv) {
        UI.menu(T('Sleep timer'), tv.sleepChoices.map(function (n) {
            return { label: minutes(n), checked: n === tv.sleep.minutes, run: function () {
                set({ sleep: n }, n ? T('TV off in {0} min', n) : T('Sleep timer off'));
            } };
        }));
    }

    function pictureMenu(tv) {
        UI.menu(T('Picture mode'), tv.picture.map(function (m) {
            return { label: T(m.name), checked: m.on, run: function () { set({ picture: m.id }, T('Picture mode') + ': ' + T(m.name)); } };
        }));
    }

    // The apps that are still open behind Arn0, with the names Arn0 shows.
    function runningApps(tv) {
        return Home.namesOf(tv.running || []);
    }

    function appsMenu(apps) {
        UI.menu(T('Close which app?'), apps.map(function (a) {
            return { label: a.label, run: function () {
                UI.toast(T('Closing {0}…', a.label));
                set({ close: a.id }, T('{0} is closed', a.label));
            } };
        }));
    }

    function open() {
        var from = UI.current();
        UI.toast(T('Asking the TV…'));
        request(null, function (tv, error) {
            if (UI.current() !== from || document.hidden) return;       // went elsewhere in the meantime
            if (!tv) return UI.toast(error ? T('The TV could not be asked') : T('Vetro does not answer'));
            var options = [];
            if (tv.sleep) options.push({ label: T('Sleep timer'), note: sleepText(tv), run: function () { sleepMenu(tv); } });
            if (tv.picture.length) options.push({ label: T('Picture mode'), note: pictureText(tv), run: function () { pictureMenu(tv); } });
            var apps = runningApps(tv);
            if (apps.length) {
                options.push({ label: T('Close apps'), note: apps.map(function (a) { return a.label; }).join(', '), run: function () { appsMenu(apps); } });
            }
            if (!options.length) return UI.toast(T('Not available on this TV now'));
            UI.menu('TV', options);
        });
    }

    window.TvMenu = { open: open };
})();
