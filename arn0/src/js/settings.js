/* Settings: overview, Background, Apps on Home, Consoles, Appearance, Samsung, Advanced. */
(function () {
    'use strict';

    var $ = UI.$;
    var el = UI.el;
    var KEY = UI.KEY;
    var THUMB_COLS = 6;

    // Samsung's on-screen keyboard (IME) sends these for its Done / Cancel buttons.
    var IME_DONE = 65376;
    var IME_CANCEL = 65385;

    // Samsung's own home screen (Smart Hub); TV settings are one press away from there.
    // Opening com.samsung.tv.coba.setting directly does not work on the Q70B: a plain launch
    // fails (UnknownError) and app controls are accepted but show nothing.
    var SAMSUNG_HOME = 'com.samsung.tv.csfs';

    var LOGOS = [
        { key: 'playstation', label: 'PlayStation' },
        { key: 'xbox', label: 'Xbox' },
        { key: 'switch', label: 'Nintendo Switch' },
        { key: '', label: T('None') }
    ];

    var METHODS = [
        { key: 'switch+viewer', label: T('TV input'), hint: T('Game Mode works') },
        { key: 'inapp', label: T('Inside the launcher'), hint: T('Back returns here') }
    ];

    // ---------- Generic list pages

    // entries: [{ label, value, mini, run }]
    function renderList(list, entries) {
        list.innerHTML = '';
        entries.forEach(function (e) {
            var li = el('li', 'setting-row');
            if (e.mini) li.appendChild(e.mini);
            li.appendChild(el('span', 'setting-label', e.label));
            li.appendChild(el('span', 'setting-value', e.value || ''));
            li._item = e;
            list.appendChild(li);
        });
    }

    /*
     * A two-column list fills the first column before the second, so visual row r holds items
     * r and r + rowCount. The focus grid has to be built that way round or Down would jump
     * across columns.
     */
    function columnRows(items) {
        var rowCount = Math.ceil(items.length / 2);
        var rows = [];
        for (var r = 0; r < rowCount; r++) {
            var row = [items[r]];
            if (items[r + rowCount]) row.push(items[r + rowCount]);
            rows.push(row);
        }
        return rows;
    }

    function registerList(name, entries, hints, twoColumn) {
        var view = $(name);
        var list = view.querySelector('ul');
        var render = function () {
            renderList(list, entries());
            // Set in JS so the split follows the number of entries rather than a hard-coded four.
            if (twoColumn) {
                list.style.gridTemplateRows =
                    'repeat(' + Math.ceil(list.children.length / 2) + ', auto)';
            }
        };
        UI.register(name, {
            el: view,
            rows: function () {
                var items = UI.children(list);
                return twoColumn ? columnRows(items) : items.map(function (li) { return [li]; });
            },
            onShow: render,
            activate: function (item) { item.run(); },
            hints: hints
        });
        return render;
    }

    var opening = false;
    function openSamsungHome() {
        if (opening) return;
        opening = true;
        DevLog.log('Open Samsung Home');
        Apps.launch(SAMSUNG_HOME).catch(function (err) {
            DevLog.log('Samsung Home failed: ' + DevLog.errorText(err));
            UI.toast(T('Could not open {0}: {1}', 'Samsung Home', DevLog.errorText(err)));
        }).then(function () { opening = false; });
    }

    // ---------- Overview

    function wallpaperSummary() {
        var p = Prefs.get().wallpaper;
        if (p.mode === 'off') return T('Off');
        if (p.mode === 'rotate') return T('Rotate') + ' · ' + Wallpaper.interval(p.interval).label.toLowerCase();
        var w = Wallpaper.find(p.photo);
        return w ? T(w.title) : T('Photo');
    }

    function overviewEntries() {
        var a = Prefs.get().appearance;
        var shown = Home.inputs().filter(function (i) { return !i.hidden; }).length;
        return [
            { label: T('Background'), value: wallpaperSummary(), run: function () { UI.show('bg'); } },
            { label: T('Apps on Home'), value: T('{0} apps', Home.homeItems().length), run: function () { UI.show('homeapps'); } },
            { label: T('Consoles'), value: T('{0} on Home', shown), run: function () { UI.show('consoles'); } },
            { label: T('Appearance'), value: Appearance.font(a.font).label + ' · ' + (a.clock === '12h' ? T('12-hour') : T('24-hour')), run: function () { UI.show('appearance'); } },
            { label: T('Navigation sound'), value: soundSummary(), run: function () { UI.show('sound-settings'); } },
            { label: T('Screen saver'), value: screensaverSummary(), run: function () { UI.show('screensaver-settings'); } },
            { label: T('Weather'), value: Weather.place() || T('Off'), run: function () { UI.show('weather'); } },
            { label: T('Sleep timer'), value: T('And picture mode'), run: TvMenu.open },
            { label: T('Samsung Home'), value: T('Smart Hub and TV settings'), run: openSamsungHome },
            { label: T('Advanced'), value: T('Refresh, reset, Lab'), run: function () { UI.show('advanced'); } }
        ];
    }

    // ---------- Chips (Background, Appearance)

    function chip(label, on, item) {
        var c = el('div', 'chip' + (on ? ' on' : ''), label);
        c._item = item;
        return c;
    }

    function chipRows(container) {
        var rows = [];
        UI.children(container).forEach(function (block) {
            if (block.classList.contains('hidden')) return;
            var chips = block.querySelector('.chips, .thumbs');
            if (!chips) return;
            if (chips.classList.contains('thumbs')) rows = rows.concat(UI.chunk(UI.children(chips), THUMB_COLS));
            else rows.push(UI.children(chips));
        });
        return rows;
    }

    // ---------- Background

    function renderBackground() {
        var p = Prefs.get().wallpaper;

        var modes = $('bg-mode');
        modes.innerHTML = '';
        [['off', T('Off')], ['photo', T('Photo')], ['rotate', T('Rotate')]].forEach(function (m) {
            modes.appendChild(chip(m[1], p.mode === m[0], { kind: 'mode', key: m[0] }));
        });

        var intervals = $('bg-interval');
        intervals.innerHTML = '';
        Wallpaper.INTERVALS.forEach(function (i) {
            intervals.appendChild(chip(i.label, p.interval === i.key, { kind: 'interval', key: i.key }));
        });
        $('bg-interval-block').classList.toggle('hidden', p.mode !== 'rotate');

        var source = $('bg-source');
        source.innerHTML = '';
        [['all', T('All')], ['own', T('Only your own')]].forEach(function (s) {
            source.appendChild(chip(s[1], p.source === s[0], { kind: 'source', key: s[0] }));
        });
        $('bg-source-block').classList.toggle('hidden', p.mode !== 'rotate' || !Wallpaper.own().length);

        var photos = $('bg-photos');
        photos.innerHTML = '';
        Wallpaper.list().forEach(function (w) {
            var t = el('div', 'thumb' + (p.photo === w.key ? ' on' : ''));
            var img = new Image();
            img.src = w.thumb;
            t.appendChild(img);
            t.appendChild(el('div', 'thumb-title', T(w.title)));
            t._item = { kind: 'photo', key: w.key };
            photos.appendChild(t);
        });
        $('bg-photos-block').classList.toggle('hidden', p.mode !== 'photo');
    }

    function activateBackground(item) {
        var p = Prefs.get().wallpaper;
        if (item.kind === 'mode') {
            p.mode = item.key;
            if (item.key === 'rotate') p.lastChange = Date.now();
        } else if (item.kind === 'interval') {
            p.interval = item.key;
            p.lastChange = Date.now();
        } else if (item.kind === 'source') {
            p.source = item.key;
            if (item.key === 'own' && !Wallpaper.find(p.photo).own) Wallpaper.next();
        } else if (item.kind === 'photo') {
            p.photo = item.key;
        }
        Prefs.save();
        Wallpaper.apply();
        renderBackground();
        UI.refresh();
    }

    // ---------- Appearance

    function appearanceBlocks() {
        return [
            { title: T('Language'), key: 'language', options: I18n.LANGUAGES.map(function (l) { return [l.key, l.label]; }) },
            { title: T('Clock'), key: 'clock', options: [['24h', T('24-hour')], ['12h', T('12-hour')]] },
            { title: T('Date'), key: 'showDate', options: [[true, T('Show')], [false, T('Hide')]] },
            { title: T('Date language'), key: 'locale', options: Appearance.LOCALES.map(function (l) { return [l.key, l.label]; }) },
            { title: T('Font'), key: 'font', options: Appearance.FONTS.map(function (f) { return [f.key, f.label, f.family]; }) },
            { title: T('App names'), key: 'names', options: [['always', T('Always')], ['focused', T('When selected')], ['never', T('Never')]] }
        ];
    }

    function renderAppearance() {
        var p = Prefs.get().appearance;
        var body = $('appearance-body');
        body.innerHTML = '';
        appearanceBlocks().forEach(function (b) {
            var block = el('div', 'setting-block');
            block.appendChild(el('h2', '', b.title));
            var chips = el('div', 'chips');
            b.options.forEach(function (o) {
                var c = chip(o[1], (b.key === 'language' ? I18n.language() : p[b.key]) === o[0], { key: b.key, value: o[0] });
                if (o[2]) c.style.fontFamily = o[2];
                chips.appendChild(c);
            });
            block.appendChild(chips);
            body.appendChild(block);
        });
    }

    function activateAppearance(item) {
        if (item.key === 'language') {
            // Every screen is built with its texts, so start again in the other language.
            if (item.value === I18n.language()) return;
            I18n.choose(item.value);
            location.reload();
            return;
        }
        Prefs.get().appearance[item.key] = item.value;
        Prefs.save();
        Appearance.apply();
        Home.updateClock();
        renderAppearance();
        UI.refresh();
    }

    // ---------- Navigation sound

    function soundSummary() {
        var p = Prefs.get().sound;
        return p.enabled ? T('On') + ' · ' + Sound.presetLabel() : T('Off');
    }

    function renderSound() {
        var p = Prefs.get().sound;
        var body = $('sound-body');
        body.innerHTML = '';

        var enabledBlock = el('div', 'setting-block');
        enabledBlock.appendChild(el('h2', '', T('Sound')));
        var enabledChips = el('div', 'chips');
        enabledChips.appendChild(chip(T('On'), p.enabled, { kind: 'enabled', value: true }));
        enabledChips.appendChild(chip(T('Off'), !p.enabled, { kind: 'enabled', value: false }));
        enabledBlock.appendChild(enabledChips);
        body.appendChild(enabledBlock);

        var presetBlock = el('div', 'setting-block');
        presetBlock.appendChild(el('h2', '', T('Style')));
        var presetChips = el('div', 'chips');
        Sound.presetOptions().forEach(function (preset) {
            presetChips.appendChild(chip(preset.label, p.preset === preset.key,
                { kind: 'preset', value: preset.key }));
        });
        presetBlock.appendChild(presetChips);
        body.appendChild(presetBlock);

        var previewBlock = el('div', 'setting-block');
        previewBlock.appendChild(el('h2', '', T('Try it')));
        var previewChips = el('div', 'chips');
        previewChips.appendChild(chip(T('Preview selected sound'), false, { kind: 'preview' }));
        previewBlock.appendChild(previewChips);
        body.appendChild(previewBlock);
    }

    function activateSound(item) {
        var p = Prefs.get().sound;
        if (item.kind === 'enabled') {
            p.enabled = item.value;
            Prefs.save();
            renderSound();
            UI.refresh();
            if (p.enabled) Sound.preview();
            return;
        }
        if (item.kind === 'preset') {
            p.preset = item.value;
            Prefs.save();
            renderSound();
            UI.refresh();
            Sound.preview();
            return;
        }
        if (item.kind === 'preview') Sound.preview();
    }

    // ---------- Screen saver

    function screensaverSummary() {
        var p = Prefs.get().screensaver;
        return p.enabled ? T('After {0}', Screensaver.delay().label) : T('Off');
    }

    /*
     * "Change photo" only means something while the Background is on Rotate: with a single
     * photo the screen saver holds it, exactly as Home does.
     */
    function screensaverBlocks() {
        var blocks = [
            { title: T('Screen saver'), key: 'enabled', options: [[true, T('On')], [false, T('Off')]] },
            { title: T('Start after'), key: 'delay', options: optionPairs(Screensaver.DELAYS) }
        ];
        if (Prefs.get().wallpaper.mode === 'rotate') {
            blocks.push({ title: T('Change photo every'), key: 'photoEvery', options: optionPairs(Screensaver.PHOTO_EVERY) });
        }
        blocks.push({ title: T('Go dark after'), key: 'dark', options: optionPairs(Screensaver.DARK_AFTER) });
        return blocks;
    }

    function optionPairs(list) {
        return list.map(function (o) { return [o.key, o.label]; });
    }

    function renderScreensaver() {
        var p = Prefs.get().screensaver;
        var body = $('screensaver-body');
        body.innerHTML = '';
        screensaverBlocks().forEach(function (b) {
            var block = el('div', 'setting-block');
            block.appendChild(el('h2', '', b.title));
            var chips = el('div', 'chips');
            b.options.forEach(function (o) {
                chips.appendChild(chip(o[1], p[b.key] === o[0], { key: b.key, value: o[0] }));
            });
            block.appendChild(chips);
            body.appendChild(block);
        });

        var tryBlock = el('div', 'setting-block');
        tryBlock.appendChild(el('h2', '', T('Try it')));
        var tryChips = el('div', 'chips');
        tryChips.appendChild(chip(T('Show it now'), false, { kind: 'preview' }));
        tryBlock.appendChild(tryChips);
        body.appendChild(tryBlock);
    }

    function activateScreensaver(item) {
        if (item.kind === 'preview') {
            Screensaver.open();
            return;
        }
        Prefs.get().screensaver[item.key] = item.value;
        Prefs.save();
        // Otherwise a countdown that began before the change could fire straight away.
        Screensaver.poke();
        renderScreensaver();
        UI.refresh();
    }

    // ---------- Apps on Home editor (two columns, custom navigation)

    var ed = { col: 0, idx: [0, 0], moving: -1, snapshot: null, items: [], others: [] };

    function edLoad() {
        ed.items = Home.homeItems().slice();
        var onHome = {};
        ed.items.forEach(function (i) { onHome[i.id] = true; });
        ed.others = Apps.allSorted(Home.apps(), false).filter(function (a) { return !onHome[a.id]; });
    }

    function edRow(item, moving) {
        var row = el('div', 'ed-item' + (moving ? ' moving' : ''));
        row.appendChild(Home.miniTile(item));
        row.appendChild(el('span', 'ed-label', item.label));
        if (moving) row.appendChild(el('span', 'ed-move', '↕'));
        return row;
    }

    function edRender() {
        var home = $('ed-home');
        home.innerHTML = '';
        ed.items.forEach(function (item, i) { home.appendChild(edRow(item, i === ed.moving)); });
        var other = $('ed-other');
        other.innerHTML = '';
        ed.others.forEach(function (item) { other.appendChild(edRow(item, false)); });
        $('ed-home-title').textContent = T('On Home') + ' · ' + ed.items.length;
        $('ed-other-title').textContent = T('Add apps') + ' · ' + ed.others.length;
        if (!ed.others.length) ed.col = 0;
    }

    function edFocusEl() {
        var list = [$('ed-home'), $('ed-other')][ed.col];
        if (!list.children.length) return null;
        ed.idx[ed.col] = UI.clamp(ed.idx[ed.col], 0, list.children.length - 1);
        return list.children[ed.idx[ed.col]];
    }

    function edSave() {
        Home.setHomeItems(ed.items);
        edLoad();
    }

    /*
     * Focus plus hints, but the hint bar is only rebuilt when its content would actually differ.
     * Arrowing through the list is the hot path on this screen and should not churn the DOM.
     */
    function edRefresh() {
        var sig = ed.col + '/' + (ed.moving >= 0);
        if (sig !== ed.hintSig) {
            ed.hintSig = sig;
            UI.refreshHints();
        }
        UI.refresh();
    }

    function edKey(k) {
        var moving = ed.moving >= 0;
        if (k === KEY.UP || k === KEY.DOWN) {
            var d = k === KEY.UP ? -1 : 1;
            if (moving) {
                var to = ed.moving + d;
                if (to < 0 || to >= ed.items.length) return true;
                var tmp = ed.items[to];
                ed.items[to] = ed.items[ed.moving];
                ed.items[ed.moving] = tmp;
                ed.moving = to;
                ed.idx[0] = to;
                edRender();
            } else {
                ed.idx[ed.col] += d;
            }
            edRefresh();
            return true;
        }
        if (k === KEY.LEFT || k === KEY.RIGHT) {
            if (!moving) {
                var col = k === KEY.LEFT ? 0 : 1;
                if ([$('ed-home'), $('ed-other')][col].children.length) ed.col = col;
                edRefresh();
            }
            return true;
        }
        if (k === KEY.ENTER) {
            if (ed.col === 0) {
                if (moving) {
                    ed.moving = -1;
                    ed.snapshot = null;
                    edSave();
                    edRender();
                } else {
                    edMenu();
                }
            } else if (ed.others.length) {
                var added = ed.others[ed.idx[1]];
                ed.items.push(added);
                edSave();
                edRender();
                UI.toast(T('Added {0} to Home', added.label));
            }
            edRefresh();
            return true;
        }
        return false;
    }

    function edMenu() {
        var i = ed.idx[0];
        var item = ed.items[i];
        if (!item) return;
        var options = [
            {
                label: T('Rename'), run: function () {
                    rename(item.label, function (name) { edRename(i, name); },
                        { maxLength: Apps.MAX_NAME, allowEmpty: true });
                }
            }
        ];
        if (item.customName) {
            options.push({
                label: T('Original name') + ' · ' + item.originalLabel, run: function () { edRename(i, ''); }
            });
        }
        UI.menu(item.label, options.concat([
            {
                label: T('Move'), run: function () {
                    ed.moving = i;
                    ed.snapshot = ed.items.slice();
                    edRender();
                    UI.refresh();
                }
            },
            {
                label: T('Remove from Home'), run: function () {
                    if (ed.items.length <= 1) {
                        UI.toast(T('Home needs at least one app'));
                        return;
                    }
                    ed.items.splice(i, 1);
                    edSave();
                    edRender();
                    UI.refresh();
                }
            },
            { label: T('Cancel') }
        ]));
    }

    // Empty (or only spaces) goes back to the original name.
    function edRename(i, value) {
        var item = ed.items[i];
        if (!item) return;
        var name = Apps.cleanName(value);
        if (name === item.originalLabel) name = '';
        ed.items[i] = Apps.renamed(item, name);
        edSave();
        edRender();
        UI.refresh();
        UI.toast(name ? T('Renamed to {0}', name) : T('Back to {0}', item.originalLabel));
    }

    function edBack() {
        if (ed.moving < 0) return false;
        ed.items = ed.snapshot;
        ed.moving = -1;
        ed.snapshot = null;
        edRender();
        UI.refresh();
        return true;
    }

    // ---------- Consoles

    var renderConsoles = null;

    function methodOf(input) {
        var key = input.method || window.LAUNCHER_CONFIG.inputMethod;
        return METHODS.find(function (m) { return m.key === key; }) || METHODS[0];
    }

    function logoOf(input) {
        return LOGOS.find(function (l) { return l.key === (input.brand || ''); }) || LOGOS[3];
    }

    function consoleEntries() {
        var entries = Home.inputs().map(function (input, i) {
            return {
                label: input.label,
                value: input.hidden ? T('Hidden') : 'HDMI ' + input.hdmi + ' · ' + methodOf(input).label,
                mini: Home.miniInputTile(input),
                run: function () { consoleMenu(i); }
            };
        });
        entries.push({ label: T('+ Add a console'), value: '', run: addConsole });
        return entries;
    }

    function editInputs(change) {
        var list = Home.inputs().map(function (i) { return Object.assign({}, i); });
        change(list);
        Home.setInputs(list);
        renderConsoles();
        UI.refresh();
    }

    function consoleMenu(i) {
        var c = Home.inputs()[i];
        var count = Home.inputs().length;
        var status = Home.hdmiStatus();
        var options = [
            {
                label: T('Rename'), run: function () {
                    rename(c.label, function (name) { editInputs(function (l) { l[i].label = name; }); });
                }
            },
            {
                label: T('HDMI port') + ' · HDMI ' + c.hdmi, run: function () {
                    UI.menu(T('HDMI port'), [1, 2, 3, 4].map(function (n) {
                        return {
                            label: 'HDMI ' + n + (status[n] ? ' · ' + T('connected') : ''),
                            checked: n === c.hdmi,
                            run: function () { editInputs(function (l) { l[i].hdmi = n; }); }
                        };
                    }));
                }
            },
            {
                label: T('Logo') + ' · ' + logoOf(c).label, run: function () {
                    UI.menu(T('Logo'), LOGOS.map(function (logo) {
                        return {
                            label: logo.label,
                            checked: logo.key === (c.brand || ''),
                            run: function () { editInputs(function (l) { l[i].brand = logo.key; }); }
                        };
                    }));
                }
            },
            {
                label: T('Opens') + ' · ' + methodOf(c).label, run: function () {
                    UI.menu(T('Opens'), METHODS.map(function (m) {
                        return {
                            label: m.label + ' · ' + m.hint,
                            checked: m.key === methodOf(c).key,
                            run: function () { editInputs(function (l) { l[i].method = m.key; }); }
                        };
                    }));
                }
            },
            {
                label: c.hidden ? T('Show on Home') : T('Hide from Home'),
                run: function () { editInputs(function (l) { l[i].hidden = !c.hidden; }); }
            }
        ];
        if (i > 0) {
            options.push({ label: T('Move earlier'), run: function () { editInputs(function (l) { l.splice(i - 1, 0, l.splice(i, 1)[0]); }); } });
        }
        if (i < count - 1) {
            options.push({ label: T('Move later'), run: function () { editInputs(function (l) { l.splice(i + 1, 0, l.splice(i, 1)[0]); }); } });
        }
        options.push({
            label: T('Remove'), run: function () {
                UI.menu(T('Remove {0}?', c.label), [
                    { label: T('Remove'), run: function () { editInputs(function (l) { l.splice(i, 1); }); } },
                    { label: T('Cancel') }
                ]);
            }
        });
        options.push({ label: T('Cancel') });
        UI.menu(c.label, options);
    }

    function addConsole() {
        var used = {};
        Home.inputs().forEach(function (i) { used[i.hdmi] = true; });
        var port = [1, 2, 3, 4].find(function (n) { return !used[n]; }) || 1;
        editInputs(function (l) { l.push({ hdmi: port, label: 'Console', brand: '' }); });
        var index = Home.inputs().length - 1;
        rename('Console', function (name) { editInputs(function (l) { l[index].label = name; }); });
    }

    // ---------- Rename dialog (uses Samsung's on-screen keyboard)

    var renameDone = null;
    var renameAllowEmpty = false;
    var RENAME_MAX = 28;    // consoles; an app on Home takes Apps.MAX_NAME

    // opts: maxLength (default 28), allowEmpty (an empty name is passed on, e.g. to go back to the original).
    function rename(current, done, opts) {
        opts = opts || {};
        renameDone = done;
        renameAllowEmpty = !!opts.allowEmpty;
        $('rename-title').textContent = opts.title || T('Name');
        var input = $('rename-input');
        input.maxLength = opts.maxLength || RENAME_MAX;
        input.value = current;
        UI.show('rename');
    }

    function closeRename(save) {
        var input = $('rename-input');
        var value = input.value.trim();
        var done = renameDone;
        renameDone = null;
        input.blur();
        UI.back();
        if (save && done && (value || renameAllowEmpty)) done(value);
    }

    // ---------- Weather

    var renderWeather = null;

    function weatherChanged() {
        renderWeather();
        Home.renderWeather();
        UI.refresh();
    }

    function askPlace() {
        rename('', function (text) {
            UI.toast(T('Looking for {0}…', text));
            Weather.search(text, function (places, failed) {
                if (!UI.isVisible('weather')) return;       // went elsewhere in the meantime
                if (!places.length) return UI.toast(failed ? T('The weather service does not answer') : T('{0} was not found', text));
                UI.menu(T('Which place?'), places.map(function (p) {
                    return {
                        label: p.name + (p.detail ? ' · ' + p.detail : ''), run: function () {
                            Weather.setPlace(p);
                            weatherChanged();
                        }
                    };
                }).concat([{ label: T('Cancel') }]));
            });
        }, { title: T('Place'), maxLength: 40 });
    }

    function weatherEntries() {
        var p = Prefs.get().weather;
        var entries = [{ label: T('Place'), value: Weather.place() || T('Not chosen'), run: askPlace }];
        if (!Weather.configured()) return entries;
        entries.push({
            label: T('On Home'), value: p.home ? T('On') : T('Off'), run: function () {
                p.home = !p.home;
                Prefs.save();
                weatherChanged();
            }
        });
        entries.push({
            label: T('Temperature'), value: p.unit === 'fahrenheit' ? '°F' : '°C', run: function () {
                Weather.setUnit(p.unit === 'fahrenheit' ? 'celsius' : 'fahrenheit');
                weatherChanged();
            }
        });
        if (p.place) {
            entries.push({
                label: T('Remove place'), value: p.place, run: function () {
                    Weather.setPlace(null);
                    weatherChanged();
                }
            });
        }
        return entries;
    }

    // ---------- Advanced

    function restoreSettings() {
        Backup.look(function (copy) {
            if (!copy) return UI.toast(Backup.describe());
            UI.menu(T('Restore settings?'), [
                { label: T('Restore'), run: function () { Backup.restore(copy); } },
                { label: T('Cancel') }
            ]);
        });
    }

    var renderAdvanced = null;

    function advancedEntries() {
        var entries = [
            {
                label: T('Refresh app list'), value: T('After installing or removing apps'), run: function () {
                    UI.toast(T('Refreshing the app list…'));
                    Home.reloadApps().then(function (ok) {
                        UI.toast(T(ok ? 'App list refreshed' : 'The app list could not be refreshed'));
                    });
                }
            }
        ];
        entries.push({ label: T('Updates'), value: Updates.describe(), run: Updates.look });
        entries.push({
            label: T('Tell me about updates'), value: Prefs.get().updates.notify ? T('On, looks once a day') : T('Off'), run: function () {
                Prefs.get().updates.notify = !Prefs.get().updates.notify;
                Prefs.save();
                renderAdvanced();
                UI.refresh();
                Updates.daily();
            }
        });
        if (window.LAUNCHER_CONFIG.devLogUrl) {
            entries.push({
                label: T('Export settings'), value: T('Sends them to the Mac log'), run: function () {
                    DevLog.log('Settings export', Prefs.get());
                    UI.toast(T('Settings sent to the Mac log'));
                }
            });
        }
        entries.push({ label: T('Restore settings'), value: Backup.describe(), run: restoreSettings });
        entries.push({
            label: T('Reset all settings'), value: T('Back to the defaults'), run: function () {
                UI.menu(T('Reset all settings?'), [
                    {
                        label: T('Reset'), run: function () {
                            Prefs.reset();
                            location.reload();
                        }
                    },
                    { label: T('Cancel') }
                ]);
            }
        });
        entries.push({ label: T('Lab'), value: T('Developer tests'), run: function () { UI.show('lab'); } });
        return entries;
    }

    // ---------- Registration

    function init() {
        registerList('settings', overviewEntries,
            [['OK', T('Change')], ['◀ ▶', T('Switch column')], ['Back', T('Home')]], true);
        renderAdvanced = registerList('advanced', advancedEntries, [['OK', T('Run')], ['Back', T('Settings')]]);
        Updates.onChange(function () {
            if (UI.isVisible('advanced')) {
                renderAdvanced();
                UI.refresh();
            }
        });
        renderWeather = registerList('weather', weatherEntries, [['OK', T('Change')], ['Back', T('Settings')]]);
        renderConsoles = registerList('consoles', consoleEntries,
            [['OK', T('Options')], ['Back', T('Settings')]]);

        UI.register('bg', {
            el: $('bg-settings'),
            rows: function () { return chipRows($('bg-body')); },
            onShow: renderBackground,
            activate: activateBackground,
            hints: [['OK', T('Select')], ['Back', T('Settings')]]
        });

        UI.register('appearance', {
            el: $('appearance'),
            rows: function () { return chipRows($('appearance-body')); },
            onShow: renderAppearance,
            activate: activateAppearance,
            hints: [['OK', T('Select')], ['Back', T('Settings')]]
        });

        UI.register('sound-settings', {
            el: $('sound-settings'),
            rows: function () { return chipRows($('sound-body')); },
            onShow: renderSound,
            activate: activateSound,
            hints: [['OK', T('Select / Preview')], ['Back', T('Settings')]]
        });

        UI.register('screensaver-settings', {
            el: $('screensaver-settings'),
            rows: function () { return chipRows($('screensaver-body')); },
            onShow: renderScreensaver,
            activate: activateScreensaver,
            hints: [['OK', T('Select')], ['Back', T('Settings')]]
        });

        UI.register('homeapps', {
            el: $('homeapps'),
            onShow: function (opts) {
                if (!opts.back) {
                    ed.col = 0;
                    ed.idx = [0, 0];
                    ed.moving = -1;
                }
                edLoad();
                edRender();
            },
            focusEl: edFocusEl,
            onKey: edKey,
            onBack: edBack,
            hints: function () {
                if (ed.moving >= 0) {
                    return [['▲ ▼', T('Reorder')], ['OK', T('Drop here')], ['Back', T('Cancel')]];
                }
                return [
                    ['OK', ed.col === 0 ? T('Options') : T('Add to Home')],
                    ['◀ ▶', T('Switch column')],
                    ['Back', T('Settings')]
                ];
            }
        });

        UI.register('rename', {
            el: $('rename'),
            overlay: true,
            focusEl: function () { return $('rename-input'); },
            hints: [['OK', T('Save')], ['Back', T('Cancel')]],
            onShow: function () {
                setTimeout(function () {
                    var input = $('rename-input');
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                }, 0);
            },
            onKey: function (k) {
                if (k === KEY.ENTER || k === IME_DONE) {
                    closeRename(true);
                    return true;
                }
                if (k === KEY.BACK || k === KEY.ESC || k === IME_CANCEL) {
                    closeRename(false);
                    return true;
                }
                return 'pass';
            }
        });

        Home.onAppsChanged(function () {
            if (UI.isVisible('homeapps') && ed.moving < 0) {
                edLoad();
                edRender();
                UI.refresh();
            }
        });
    }

    window.Settings = { init: init, rename: rename };
})();
