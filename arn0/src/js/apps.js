/* App listing, filtering and launching on top of tizen.application. */
(function () {
    'use strict';

    // Samsung's `show` flag still lets many services through (e.g. ep-dataservice-app).
    // Store apps have ids like "AbCdEfGhIj.Name"; a few consumer apps ship preinstalled with system ids.
    var STORE_ID = /^[A-Za-z0-9]{10}\.[A-Za-z0-9_-]+$/;
    var NUMERIC_ID = /^\d{9,13}$/;
    var PRELOADED = [
        'org.tizen.netflix-app', 'org.tizen.primevideo', 'org.tizen.apple.apple-music',
        'org.tizen.browser', 'com.samsung.tv.aria-video'
    ];
    var INTERNAL = [
        'adplatform.ADPlayer', 'WykOS4t4F0.cmsWebApp', '25emanual3.emanual',
        'ZODRT12q2l.WebAccountExtension', 'ByJlgt0XeD.CastSettingsApp', 'tv6pbVMQFF.PrivacyChoices',
        '2022ePop01.SmartTV', 'w2VwCK465D.OTApp', 'J9fZJDMi1v.SecurityCenter'
    ];
    var NOISE = /service|worker|preview|promotion|plugin|launcher|test|sdk|^ep[ -]|factory|daemon|dummy|agent|e-?manual|account|adplayer|privacy|security/i;

    function withTimeout(promise, ms, what) {
        return new Promise(function (resolve, reject) {
            var timer = setTimeout(function () { reject(new Error(what + ': the TV did not respond')); }, ms);
            promise.then(function (v) { clearTimeout(timer); resolve(v); },
                function (e) { clearTimeout(timer); reject(e); });
        });
    }

    function selfAppId() {
        try {
            return tizen.application.getCurrentApplication().appInfo.id;
        } catch (e) {
            return null;
        }
    }

    function getInstalledApps() {
        return withTimeout(new Promise(function (resolve, reject) {
            tizen.application.getAppsInfo(resolve, reject);
        }), 8000, 'App list');
    }

    function launch(appId) {
        return withTimeout(new Promise(function (resolve, reject) {
            tizen.application.launch(appId, resolve, reject);
        }), 8000, 'Launch');
    }

    var TIZENTUBE = 'xvvl3S1TT1.TizenTubeStandalone';

    // Opens TizenTube with a video. Closed, it takes the video from the arguments (as when a phone sends one); still open in the
    // background, it only comes back on screen and asks its own service which video it was opened for.
    function launchVideo(videoId) {
        try {
            var xhr = new XMLHttpRequest();
            xhr.open('POST', 'http://localhost:8100/tizentube/open?v=' + encodeURIComponent(videoId));
            xhr.timeout = 2000;
            xhr.send();
        } catch (e) {
            // Its service is not running, so neither is TizenTube.
        }
        return withTimeout(new Promise(function (resolve, reject) {
            tizen.application.launchAppControl(new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', null, null, null, [
                new tizen.ApplicationControlData('module', [JSON.stringify({ args: 'v=' + videoId })])
            ]), TIZENTUBE, resolve, reject);
        }), 8000, 'Launch');
    }

    function isConsumer(app) {
        if (PRELOADED.indexOf(app.id) >= 0) return true;
        if (!app.show || INTERNAL.indexOf(app.id) >= 0) return false;
        if (!STORE_ID.test(app.id) && !NUMERIC_ID.test(app.id)) return false;
        return !NOISE.test(app.name + ' ' + app.id);
    }

    // Everything launchable with a name, minus ourselves. Curated entries match against this,
    // so any app can still be pinned by id even if the consumer filter hides it.
    function launchable(apps) {
        var self = selfAppId();
        var seen = {};
        return apps.filter(function (a) {
            if (!a.name || a.id === self || seen[a.id]) return false;
            seen[a.id] = true;
            return true;
        });
    }

    function curated(apps, cfg) {
        var used = {};
        var out = [];
        (cfg.apps || []).forEach(function (entry) {
            var re = entry.match ? new RegExp(entry.match, 'i') : null;
            var candidates = apps.filter(function (a) {
                if (used[a.id]) return false;
                if (entry.id) return a.id === entry.id;
                return re && (re.test(a.id) || re.test(a.name));
            });
            // Prefer a visible consumer app when several match (e.g. Netflix and a Netflix service).
            var app = candidates.find(isConsumer) || candidates[0];
            if (app) {
                used[app.id] = true;
                out.push(toItem(app, entry));
            }
        });
        return out;
    }

    function allSorted(apps, showEverything) {
        return apps
            .filter(function (a) { return showEverything ? a.show : isConsumer(a); })
            .map(function (a) { return toItem(a, {}); })
            .sort(function (x, y) { return x.label.localeCompare(y.label); });
    }

    // Store names often carry a tagline: "Spotify - Music and Podcasts", "TF1+ : Streaming, …"
    function shortName(name) {
        return name.split(/\s+[-:|–]\s+/)[0].trim() || name;
    }

    /*
     * Your own name for a Home app (Settings → Apps on Home → Rename). It is kept apart from the label, which stays the
     * original name (config.js label, else the store name), so "Original name" can always bring it back. 18 characters
     * fit under a tile at the app-name size; control characters are dropped. Anything else in storage reads as no name.
     */
    var MAX_NAME = 18;

    function cleanName(value) {
        if (typeof value !== 'string') return '';
        var chars = Array.from(value.replace(/[\u0000-\u001f\u007f]/g, '').trim());
        return chars.slice(0, MAX_NAME).join('').trim();
    }

    // The item under another name; no name (or the original one) goes back to the original.
    function renamed(item, value) {
        var name = cleanName(value);
        if (name === item.originalLabel) name = '';
        return Object.assign({}, item, { label: name || item.originalLabel, customName: name || null });
    }

    function toItem(app, entry) {
        var original = entry.label || shortName(app.name);
        var custom = cleanName(entry.name);
        return {
            kind: 'app',
            id: app.id,
            label: custom || original,
            originalLabel: original,
            customName: custom || null,
            // Matched on the app (its id and store name) or the saved brand key, never on the name shown.
            brand: entry.brand ? findBrand(entry.brand) : findBrand(app),
            iconPath: app.iconPath || ''
        };
    }

    function describe(app) {
        return {
            id: app.id, name: app.name, show: app.show, packageId: app.packageId,
            categories: app.categories ? Array.prototype.slice.call(app.categories) : [],
            iconPath: app.iconPath, version: app.version, consumer: isConsumer(app)
        };
    }

    window.Apps = {
        getInstalledApps: getInstalledApps,
        launchable: launchable,
        curated: curated,
        allSorted: allSorted,
        describe: describe,
        cleanName: cleanName,
        renamed: renamed,
        MAX_NAME: MAX_NAME,
        launch: launch,
        launchVideo: launchVideo,
        TIZENTUBE: TIZENTUBE,
        withTimeout: withTimeout
    };
})();
