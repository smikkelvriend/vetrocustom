/* Wallpaper display and rotation, driven by Prefs.wallpaper. */
(function () {
    'use strict';

    var INTERVALS = [
        { key: 'open', label: T('Each time Home opens'), ms: 0 },
        { key: '30s', label: '30 s', ms: 30 * 1000 },
        { key: '5m', label: '5 min', ms: 5 * 60 * 1000 },
        { key: '15m', label: '15 min', ms: 15 * 60 * 1000 },
        { key: '1h', label: T('1 hour'), ms: 60 * 60 * 1000 },
        { key: '1d', label: T('Daily'), ms: 24 * 60 * 60 * 1000 }
    ];

    var token = 0;

    // The owner's own photos, added in Vetro's dashboard and kept by Vetro on this TV. The ids are remembered, so Home can ask for
    // the right photo at once at the next start.
    var OWN_URL = 'http://127.0.0.1:8099/arn0-photos/';
    var OWN_KEY = 'arn0.photos.v1';
    var own = [];

    function readOwn(ids) {
        own = (Array.isArray(ids) ? ids : []).filter(function (id) { return /^[a-z0-9]{8,24}$/.test(id); }).map(function (id, i) {
            return { key: 'own-' + id, title: T('Own photo {0}', i + 1), file: OWN_URL + id + '.jpg', thumb: OWN_URL + id + '-s.jpg', own: true };
        });
    }

    try {
        readOwn(JSON.parse(localStorage.getItem(OWN_KEY)));
    } catch (e) {
        own = [];
    }

    function setOwn(ids) {
        var before = own.map(function (w) { return w.key; }).join();
        readOwn(ids);
        if (own.map(function (w) { return w.key; }).join() === before) return;
        localStorage.setItem(OWN_KEY, JSON.stringify(own.map(function (w) { return w.key.slice(4); })));
        apply();
    }

    function list() { return own.concat(window.WALLPAPERS || []); }

    // What Rotate goes through.
    function cycle() { return Prefs.get().wallpaper.source === 'own' && own.length ? own : list(); }

    function find(key) {
        return list().find(function (w) { return w.key === key; }) || (window.WALLPAPERS || [])[0] || null;
    }

    function interval(key) {
        var find = function (k) { return INTERVALS.find(function (i) { return i.key === k; }); };
        return find(key) || find('15m');
    }

    function bg() { return document.getElementById('bg'); }

    // The next image is decoded before it replaces the current one, so the screen never flashes empty.
    // No wallpaper falls back to the stylesheet's plain gradient (img/bg.jpg).
    function display(w, tries) {
        var t = ++token;
        if (!w) {
            bg().style.backgroundImage = '';
            return;
        }
        var img = new Image();
        img.onload = function () {
            if (t === token) bg().style.backgroundImage = 'url("' + w.file + '")';
        };
        img.onerror = function () {
            DevLog.log('Wallpaper failed to load: ' + w.file);
            // After a cold start Vetro, which has the owner's photos, can be up 100 s later than Arn0 (measured on a QE43Q7F).
            if (w.own && (tries || 0) < 48) setTimeout(function () { if (t === token) display(w, (tries || 0) + 1); }, 5000);
        };
        img.src = w.file;
    }

    function apply() {
        var p = Prefs.get().wallpaper;
        display(p.mode === 'off' ? null : find(p.photo));
    }

    function next() {
        var p = Prefs.get().wallpaper;
        var l = cycle();
        if (!l.length) return null;
        var i = l.findIndex(function (w) { return w.key === p.photo; });
        p.photo = l[(i + 1) % l.length].key;
        p.lastChange = Date.now();
        if (p.mode === 'off') p.mode = 'photo';
        Prefs.save();
        apply();
        return find(p.photo);
    }

    function due() {
        var p = Prefs.get().wallpaper;
        var ms = interval(p.interval).ms;
        return p.mode === 'rotate' && ms > 0 && Date.now() - p.lastChange >= ms;
    }

    // Called when Home appears (launch or return from another app).
    function homeShown() {
        var p = Prefs.get().wallpaper;
        if (p.mode === 'rotate' && (p.interval === 'open' || due())) next();
    }

    function start() {
        apply();
        homeShown();
        // The screen saver has its own photo cycle and covers Home completely, so rotating
        // underneath it would only decode images nobody can see — and move the photo Home
        // comes back to.
        setInterval(function () {
            if (window.Screensaver && Screensaver.isOpen()) return;
            if (!document.hidden && due()) next();
        }, 5 * 1000);
    }

    window.Wallpaper = {
        INTERVALS: INTERVALS,
        list: list,
        cycle: cycle,
        own: function () { return own; },
        setOwn: setOwn,
        find: find,
        interval: interval,
        apply: apply,
        next: next,
        homeShown: homeShown,
        start: start
    };
})();
