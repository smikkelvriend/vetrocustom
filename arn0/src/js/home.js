/* Home, All apps and Lab screens; app list loading, launching and HDMI inputs. */
(function () {
    'use strict';

    var CACHE_KEY = 'arn0.apps.v1';
    var REFRESH_AFTER_MS = 5 * 60 * 1000;
    var GRID_COLS = 5;

    var cfg = window.LAUNCHER_CONFIG;
    var log = DevLog.log;
    var $ = UI.$;
    var el = UI.el;
    var KEY = UI.KEY;

    var state = {
        apps: [],              // launchable apps from the TV (or the cache)
        appsSig: null,
        lastFetch: 0,
        showEverything: false, // All apps: bypass the consumer filter
        tvMode: false,         // HDMI shown inside the launcher
        hdmi: {}               // last known { port: connected }
    };

    // ---------- Tiles

    // Pre-coloured by scripts/build-marks.mjs
    function markEl(brand) {
        var m = new Image();
        m.className = 'mark';
        m.src = 'img/tiles/' + brand.key + '.svg';
        if (brand.pad) {
            m.style.top = brand.pad[0] + '%';
            m.style.height = (100 - 2 * brand.pad[0]) + '%';
            m.style.left = brand.pad[1] + '%';
            m.style.width = (100 - 2 * brand.pad[1]) + '%';
        }
        return m;
    }

    function initials(label) {
        var words = label.replace(/[^\w\s+]/g, ' ').trim().split(/\s+/);
        return (words[0] ? words[0][0] : '?') + (words[1] ? words[1][0] : '');
    }

    function hue(text) {
        var h = 0;
        for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 360;
        return h;
    }

    // Installed apps report a native path; it may or may not be readable from a web app.
    function tryIcon(tile, mono, path) {
        var img = new Image();
        img.className = 'icon';
        img.onload = function () {
            mono.style.display = 'none';
            tile.appendChild(img);
        };
        img.src = path.charAt(0) === '/' ? 'file://' + path : path;
    }

    function tileFace(item) {
        var tile = el('div', 'tile');
        if (item.brand) {
            tile.style.background = item.brand.bg;
            if (item.brand.text) {
                var word = el('div', 'wordmark', item.brand.text);
                word.style.color = item.brand.fg;
                tile.appendChild(word);
            } else {
                tile.appendChild(markEl(item.brand));
            }
        } else {
            // The colour follows the original name, so a renamed tile keeps its colour; the letters follow the name shown.
            tile.style.background = 'hsl(' + hue(item.originalLabel || item.label) + ',32%,24%)';
            var mono = el('div', 'mono', initials(item.label).toUpperCase());
            tile.appendChild(mono);
            if (item.iconPath) tryIcon(tile, mono, item.iconPath);
        }
        return tile;
    }

    function appTile(item) {
        var wrap = el('div', 'app');
        wrap.appendChild(tileFace(item));
        wrap.appendChild(el('div', 'label', item.label));
        wrap._item = item;
        return wrap;
    }

    // Small tile used in Settings lists.
    function miniTile(item) {
        var wrap = el('div', 'mini');
        wrap.appendChild(tileFace(item));
        return wrap;
    }

    function allAppsTile() {
        var wrap = el('div', 'app');
        var tile = el('div', 'tile all-tile');
        tile.innerHTML = '<svg viewBox="0 0 24 24" fill="#fff"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/>' +
            '<rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/>' +
            '<rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>';
        wrap.appendChild(tile);
        wrap.appendChild(el('div', 'label', T('All apps')));
        wrap._item = { kind: 'all' };
        return wrap;
    }

    function inputTile(input) {
        var brand = findBrand(input.brand || '') || { bg: '#2a2f3a', fg: '#fff', mark: null };
        var wrap = el('div', 'input');
        var tile = el('div', 'tile');
        tile.style.background = brand.bg;
        if (brand.mark) tile.appendChild(markEl(brand));
        var meta = el('div', 'meta');
        meta.appendChild(el('div', 'name', input.label));
        var port = el('div', 'port');
        var dot = el('span', 'dot');
        port.appendChild(dot);
        port.appendChild(document.createTextNode('HDMI ' + input.hdmi));
        meta.appendChild(port);
        tile.appendChild(meta);
        wrap.appendChild(tile);
        wrap._item = { kind: 'input', hdmi: input.hdmi, label: input.label, method: input.method };
        wrap._dot = dot;
        return wrap;
    }

    // Console tile for Settings lists: brand colours and logo only.
    function miniInputTile(input) {
        var brand = findBrand(input.brand || '');
        return miniTile({ label: input.label, brand: brand && { key: brand.key, bg: brand.bg, fg: brand.fg, mark: brand.mark } });
    }

    // ---------- Home content

    // Consoles: edited list from Settings, else config.js.
    function inputs() {
        return Prefs.get().inputs || cfg.inputs || [];
    }

    function setInputs(list) {
        Prefs.get().inputs = list;
        Prefs.save();
        renderHome();
    }

    // Entries shown on Home: edited list from Settings, else config.js.
    function homeEntries() {
        return Prefs.get().home || cfg.apps || [];
    }

    function homeItems() {
        return Apps.curated(state.apps, { apps: homeEntries() });
    }

    function entryOf(i) {
        // label is always the original name; your own name is a separate field, so it can be cleared again.
        var entry = { id: i.id, label: i.originalLabel || i.label };
        if (i.customName) entry.name = i.customName;
        if (i.brand) entry.brand = i.brand.key;
        return entry;
    }

    function setHomeItems(items) {
        Prefs.get().home = items.map(entryOf);
        Prefs.save();
        renderHome();
    }

    // What the row shows: the owner's choice, or the first apps of the TV as long as none of those is there.
    function rowItems() {
        var items = homeItems();
        return items.length ? items : Apps.allSorted(state.apps, false).slice(0, 8);
    }

    function renderHome() {
        var row = $('apps-row');
        setMoving(null);
        row.innerHTML = '';
        var items = rowItems();
        items.forEach(function (item) { row.appendChild(appTile(item)); });
        row.appendChild(allAppsTile());

        var row2 = $('inputs-row');
        row2.innerHTML = '';
        inputs().forEach(function (input) {
            if (!input.hidden) row2.appendChild(inputTile(input));
        });
        $('inputs-section').classList.toggle('hidden', !row2.children.length);
        applyInputStatus();
        if (UI.isVisible('home')) UI.refresh();
    }

    // ---------- OK held on an app: move, rename, take off or put on Home without going through Settings

    var moving = null;      // the tile that Left and Right carry along the row

    function setMoving(tile) {
        if (moving) moving.classList.remove('moving');
        moving = tile;
        if (moving) moving.classList.add('moving');
        if (UI.isVisible('home')) UI.refreshHints();
    }

    function tileOf(id) {
        return UI.children($('apps-row')).find(function (t) { return t._item.id === id; });
    }

    function moveKey(k) {
        if (!moving) return false;
        var row = $('apps-row');
        if (k === KEY.LEFT && moving.previousElementSibling) {
            row.insertBefore(moving, moving.previousElementSibling);
        } else if (k === KEY.RIGHT && moving.nextElementSibling && moving.nextElementSibling._item.kind === 'app') {
            row.insertBefore(moving.nextElementSibling, moving);
        } else if (k === KEY.BACK || k === KEY.ESC || k === KEY.BACKSPACE) {
            return false;   // onBack
        } else if (k === KEY.ENTER) {
            var id = moving._item.id;
            setHomeItems(UI.children(row).map(function (t) { return t._item; }).filter(function (i) { return i.kind === 'app'; }));
            UI.focusOn(tileOf(id));
            return true;
        }
        UI.focusOn(moving);
        return true;        // also the keys that do nothing now
    }

    function cancelMove() {
        var id = moving._item.id;
        renderHome();
        UI.focusOn(tileOf(id));
    }

    function renameApp(item, value) {
        var named = Apps.renamed(item, value);
        setHomeItems(rowItems().map(function (i) { return i.id === item.id ? named : i; }));
        UI.toast(named.customName ? T('Renamed to {0}', named.label) : T('Back to {0}', named.label));
    }

    function removeApp(item) {
        var left = rowItems().filter(function (i) { return i.id !== item.id; });
        if (!left.length) return UI.toast(T('Home needs at least one app'));
        setHomeItems(left);
        UI.toast(T('{0} is no longer on Home', item.label));
    }

    // "Continue watching", for TizenTube only.
    function videoOptions(item) {
        if (item.id !== Apps.TIZENTUBE) return [];
        return Backup.recent().slice(0, 3).map(function (v) {
            var left = Math.round((v.duration - v.seconds) / 60);
            return {
                label: v.title,
                note: left > 0 ? T('{0} min left', left) : '',
                run: function () {
                    runLogged('Video ' + v.id, Apps.launchVideo(v.id)).catch(function (err) {
                        UI.toast(T('Could not open {0}: {1}', v.title, DevLog.errorText(err)));
                    });
                }
            };
        });
    }

    function homeHold(item) {
        if (item.kind === 'settings') {
            TvMenu.open();
            return true;
        }
        if (item.kind === 'input') {
            UI.menu(item.label, [
                { label: T('Open'), run: function () { openInput(item); } },
                { label: T('Change consoles'), run: function () { UI.show('consoles'); } }
            ]);
            return true;
        }
        if (item.kind !== 'app') return false;
        var options = [{ label: T('Open'), run: function () { launchApp(item); } }].concat(videoOptions(item), [
            { label: T('Move'), run: function () { setMoving(tileOf(item.id)); UI.focusOn(moving); } },
            { label: T('Rename'), run: function () {
                Settings.rename(item.label, function (name) { renameApp(item, name); }, { maxLength: Apps.MAX_NAME, allowEmpty: true });
            } }
        ]);
        if (item.customName) options.push({ label: T('Original name') + ' · ' + item.originalLabel, run: function () { renameApp(item, ''); } });
        options.push({ label: T('Remove from Home'), run: function () { removeApp(item); } });
        UI.menu(item.label, options);
        return true;
    }

    function allHold(item) {
        var on = tileOf(item.id);
        UI.menu(item.label, [{ label: T('Open'), run: function () { launchApp(item); } }].concat(videoOptions(item), [
            on ? { label: T('Remove from Home'), run: function () { removeApp(on._item); } }
                : { label: T('Add to Home'), run: function () {
                    setHomeItems(rowItems().concat([item]));
                    UI.toast(T('Added {0} to Home', item.label));
                } }
        ]));
        return true;
    }

    function applyInputStatus() {
        UI.children($('inputs-row')).forEach(function (tile) {
            tile._dot.classList.toggle('on', state.hdmi[tile._item.hdmi] === true);
        });
    }

    function refreshInputStatus() {
        if (!inputs().length) return;
        Inputs.hdmiStatus().then(function (status) {
            state.hdmi = status;
            applyInputStatus();
        }).catch(function (err) {
            log('Input status unavailable: ' + DevLog.errorText(err));
        });
    }

    function renderAll() {
        var grid = $('all-grid');
        grid.innerHTML = '';
        UI.resetScroll(grid);
        var items = Apps.allSorted(state.apps, state.showEverything);
        items.forEach(function (item) { grid.appendChild(appTile(item)); });
        $('all-count').textContent = T('{0} apps', items.length);
    }

    function renderLab() {
        var actions = [
            { label: 'Send installed app list to log', run: labDumpApps },
            { label: 'Read inputs', run: labReadInputs },
            { label: 'Open Samsung TV viewer only', run: function () { runLogged('Open TV viewer', Inputs.openViewer()); } }
        ];
        if (window.Sound) actions = actions.concat(Sound.actions());
        if (window.Weather) actions = actions.concat(Weather.actions());
        if (window.RenderProbe) actions = actions.concat(RenderProbe.actions());
        if (window.PlatformProbe) actions = actions.concat(PlatformProbe.actions());
        inputs().forEach(function (input) {
            var item = { kind: 'input', hdmi: input.hdmi, label: input.label };
            var name = input.label + ' (HDMI ' + input.hdmi + ')';
            actions.push({ label: name + ': switch + viewer', run: function () { openInput(item, 'switch+viewer'); } });
            actions.push({ label: name + ': switch only', run: function () { openInput(item, 'switch'); } });
            actions.push({ label: name + ': inside launcher', run: function () { openInput(item, 'inapp'); } });
        });
        var list = $('lab-list');
        list.innerHTML = '';
        actions.forEach(function (a) {
            var li = el('li', '', a.label);
            li._item = { kind: 'lab', run: a.run };
            list.appendChild(li);
        });
        DevLog.onLine(function () {
            $('lab-log').textContent = DevLog.lines().slice(-26).join('\n');
        });
    }

    // ---------- Actions

    function runLogged(what, promise) {
        log(what + '…');
        return promise.then(function (v) {
            log(what + ': ok');
            return v;
        }, function (err) {
            log(what + ': FAILED ' + DevLog.errorText(err));
            throw err;
        });
    }

    function launchApp(item) {
        runLogged('Launch ' + item.id, Apps.launch(item.id)).catch(function (err) {
            UI.toast(T('Could not open {0}: {1}', item.label, DevLog.errorText(err)));
        });
    }

    function openInput(item, method) {
        method = method || item.method || cfg.inputMethod;
        UI.toast(T('Switching to {0}…', item.label));
        runLogged('Input HDMI ' + item.hdmi + ' via ' + method, Inputs.open(item.hdmi, method)).then(function (result) {
            log('Current source now: ' + Inputs.describeSource(Inputs.current()));
            if (result === 'inapp') enterTvMode();
        }).catch(function (err) {
            UI.toast(T('Could not switch to {0}: {1}', item.label, DevLog.errorText(err)));
        });
    }

    function enterTvMode() {
        state.tvMode = true;
        document.documentElement.classList.add('tv-mode');
    }

    function exitTvMode() {
        state.tvMode = false;
        document.documentElement.classList.remove('tv-mode');
        Inputs.hide().catch(function (err) { log('Hide input failed: ' + DevLog.errorText(err)); });
    }

    function labDumpApps() {
        runLogged('App list', Apps.getInstalledApps()).then(function (apps) {
            log('apps: ' + apps.length + ' total, ' + apps.filter(function (a) { return a.show; }).length + ' with show=true',
                apps.map(Apps.describe));
            UI.toast('Sent ' + apps.length + ' apps to the log');
        }).catch(function () {});
    }

    function labReadInputs() {
        runLogged('Inputs', Inputs.sources()).then(function (info) {
            var fmt = function (list) { return (list || []).map(Inputs.describeSource).join(', ') || 'none'; };
            log('connected: ' + fmt(info.connected));
            log('disconnected: ' + fmt(info.disconnected));
            log('current: ' + Inputs.describeSource(Inputs.current()));
        }).catch(function () {});
    }

    function nextWallpaper() {
        var w = Wallpaper.next();
        if (w) UI.toast(T(w.title) + (w.credit ? ' · ' + w.credit : ''));
    }

    // Colour keys are hidden shortcuts; everything is also reachable from Settings.
    function colourKey(k, view) {
        if (k === KEY.RED || k === KEY.R) {
            UI.show(view === 'all' ? 'home' : 'all');
        } else if (k === KEY.GREEN || k === KEY.G) {
            if (view === 'home') nextWallpaper();
        } else if (k === KEY.BLUE || k === KEY.B) {
            UI.show(view === 'lab' ? 'home' : 'lab');
        } else if (k === KEY.YELLOW || k === KEY.Y) {
            if (view === 'all') {
                state.showEverything = !state.showEverything;
                UI.show('all', { back: true });
            } else if (view === 'home' && window.RunnerGame) {
                RunnerGame.open();
            } else return false;
        } else {
            return false;
        }
        return true;
    }

    // ---------- Clock, data, lifecycle

    // Asked every ten seconds; writing the same text again would still make the TV lay out and paint it.
    function setText(node, text) {
        if (node.textContent !== text) node.textContent = text;
    }

    function updateClock() {
        var d = new Date();
        var t = Appearance.time(d);
        setText($('time-main'), t.time);
        setText($('time-suffix'), t.suffix);
        setText($('date'), Appearance.date(d));
        if (!document.hidden && UI.isVisible('home')) Weather.refresh();    // asks once an hour at most
        Backup.refresh();
        renderWeather();
    }

    var weatherShown = '';

    function renderWeather() {
        var w = Prefs.get().weather.home ? Weather.current() : null;
        var text = w ? w.temp + '  ' + w.name : '';
        if (text === weatherShown) return;
        weatherShown = text;
        $('home-weather').classList.toggle('hidden', !w);
        if (!w) return;
        $('home-wx-icon').innerHTML = w.icon;
        $('home-wx-text').textContent = text;
    }

    // The TV takes ~4 s to list its ~450 apps, so Home is drawn from the last list we saw
    // and only redrawn if a fresh list differs.
    function readCache() {
        try {
            return JSON.parse(localStorage.getItem(CACHE_KEY));
        } catch (e) {
            return null;
        }
    }

    function writeCache(apps) {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(apps));
        } catch (e) {
            // Without the cache we only lose the fast start.
        }
    }

    var listeners = [];
    /*
     * Hidden game code: Left and Right alternating three times.
     *
     * Two properties matter on a remote. It is matched against the tail of the last few keys,
     * not with a position counter, because a held key repeats and one extra press would
     * otherwise reset progress so the code could never complete. And it alternates rather than
     * repeating a key, because both auto-repeat and sweeping along a row produce runs of the
     * same key — a code made of runs fires by accident during ordinary browsing.
     */
    var gameCode = [KEY.LEFT, KEY.RIGHT, KEY.LEFT, KEY.RIGHT, KEY.LEFT, KEY.RIGHT];
    var recentKeys = [];

    function gameCodeEntered(k) {
        recentKeys.push(k);
        if (recentKeys.length > gameCode.length) recentKeys.shift();
        if (recentKeys.length < gameCode.length) return false;
        for (var i = 0; i < gameCode.length; i++) {
            if (recentKeys[i] !== gameCode[i]) return false;
        }
        recentKeys.length = 0;
        return true;
    }

    function setApps(apps) {
        var sig = apps.map(function (a) { return a.id + '|' + a.name + '|' + a.show; }).join(',');
        if (sig === state.appsSig) return;
        state.appsSig = sig;
        state.apps = apps;
        renderHome();
        if (UI.isVisible('all')) UI.show('all', { back: true });
        listeners.forEach(function (fn) { fn(); });
    }

    var listTries = 0;

    function loadApps() {
        state.lastFetch = Date.now();
        return Apps.getInstalledApps().then(function (apps) {
            var list = Apps.launchable(apps).map(function (a) {
                return { id: a.id, name: a.name, show: a.show, iconPath: a.iconPath || '' };
            });
            writeCache(list);
            setApps(list);
            return true;
        }).catch(function (err) {
            log('App list failed: ' + DevLog.errorText(err));
            // Right after the TV comes on it can be too busy to answer. Asked again on the next return to Home, and without
            // any list (a first start) by itself, because Home is empty until then.
            state.lastFetch = 0;
            if (state.apps.length) return false;
            if (listTries++ < 5) setTimeout(loadApps, 5000);
            else UI.toast(T('Could not list apps: {0}', DevLog.errorText(err)));
            return false;
        });
    }

    function registerKeys() {
        try {
            tizen.tvinputdevice.registerKeyBatch(['ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue']);
        } catch (e) {
            log('Colour keys unavailable: ' + DevLog.errorText(e));
        }
    }

    function registerViews() {
        UI.register('home', {
            el: $('home'),
            startRow: 1,
            hints: function () {
                return moving ? [['◀ ▶', T('Reorder')], ['OK', T('Drop here')], ['Back', T('Cancel')]]
                    : [['OK', T('Open')], ['Hold OK', T('Options')], ['▲', T('Settings')]];
            },
            hold: homeHold,
            onKey: moveKey,
            rows: function () {
                return [[$('gear')], UI.children($('apps-row')), UI.children($('inputs-row'))];
            },
            activate: function (item) {
                if (item.kind === 'app') launchApp(item);
                else if (item.kind === 'all') UI.show('all');
                else if (item.kind === 'input') openInput(item);
                else if (item.kind === 'settings') UI.show('settings');
            },
            // Home is the root: Back does nothing, except to stop moving a tile.
            onBack: function () {
                if (moving) cancelMove();
                return true;
            }
        });
        $('gear')._item = { kind: 'settings' };

        UI.register('all', {
            el: $('all'),
            rows: function () { return UI.chunk(UI.children($('all-grid')), GRID_COLS); },
            onShow: renderAll,
            activate: launchApp,
            hold: allHold,
            hints: [['OK', T('Open')], ['Hold OK', T('Options')], ['Back', T('Home')]]
        });

        UI.register('lab', {
            el: $('lab'),
            rows: function () { return UI.children($('lab-list')).map(function (li) { return [li]; }); },
            activate: function (item) { item.run(); },
            hints: [['OK', 'Run'], ['Back', 'Home']]
        });
    }

    function init() {
        registerKeys();
        registerViews();
        UI.setColourKey(colourKey);
        UI.setKeyHook(function (k) {
            if (state.tvMode) {
                if (k === KEY.BACK || k === KEY.ESC || k === KEY.BACKSPACE) exitTvMode();
                return true;
            }
            if (!UI.isVisible('home') || moving) { recentKeys.length = 0; return false; }
            if (gameCodeEntered(k)) {
                if (window.RunnerGame) RunnerGame.open(true);
                return true;
            }
            return false;
        });
        Appearance.apply();
        updateClock();
        Weather.onUpdate(renderWeather);
        Updates.onChange(function () { $('gear').classList.toggle('news', Updates.any()); });
        setInterval(updateClock, 10000);
        renderLab();
        var cached = readCache();
        if (cached && cached.length) setApps(cached);
        else renderHome();
        UI.show('home');
        Wallpaper.start();

        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                if (state.tvMode) exitTvMode();
                return;
            }
            updateClock();
            refreshInputStatus();
            if (UI.isVisible('home')) Wallpaper.homeShown();
            if (Date.now() - state.lastFetch > REFRESH_AFTER_MS) setTimeout(loadApps, 1500);
        });
        // With a cache, let the first frames and key presses through before the slow app list.
        setTimeout(loadApps, cached ? 2000 : 0);
        refreshInputStatus();
        log('Launcher started');
    }

    window.Home = {
        init: init,
        apps: function () { return state.apps; },
        homeItems: homeItems,
        // The apps of these ids that have a tile on Home or in All apps, under the names shown there.
        namesOf: function (ids) {
            var items = homeItems().concat(Apps.allSorted(state.apps, false));
            return ids.map(function (id) { return items.find(function (i) { return i.id === id; }); }).filter(Boolean);
        },
        setHomeItems: setHomeItems,
        inputs: inputs,
        setInputs: setInputs,
        // What is on Home now, for the dashboard (backup.js): also while it is still the row of config.js.
        shown: function () {
            var items = homeItems();
            return {
                home: items.length ? items.map(entryOf) : homeEntries().filter(function (e) { return e.id; }),
                inputs: inputs()
            };
        },
        hdmiStatus: function () { return state.hdmi; },
        // An HDMI input shown inside the launcher: no screen saver over it.
        tvMode: function () { return state.tvMode; },
        refreshInputStatus: refreshInputStatus,
        renderLab: renderLab,
        updateClock: updateClock,
        renderWeather: renderWeather,
        isMoving: function () { return !!moving; },
        reloadApps: loadApps,
        miniTile: miniTile,
        miniInputTile: miniInputTile,
        onAppsChanged: function (fn) { listeners.push(fn); }
    };
})();
