'use strict';
// Part C, the dashboard's layout (service/dashboard-layout.js): nine groups, their parts, the old addresses and the search.
// - every setting has exactly one place, and it is the place the layout names: the page is drawn with a TV that has everything
//   (every Quick settings group, every switch, the launcher, the tuner), and each card is looked up in the panels it was drawn in;
// - no switch is drawn twice;
// - the old addresses (the side menu's tabs and sub-tabs, and the names the page used inside) lead to the new place;
// - the search finds every setting.
const assert = require('assert').strict, vm = require('vm');
const layout = require('../service/dashboard-layout.js');
const quickGroups = require('../service/quick-settings.js').GROUPS;
const html = require('../service/dashboard.js')();

// ---- the layout itself -----------------------------------------------------------------------------------------------------------
const panels = new Set(), partKeys = new Set();
layout.GROUPS.forEach(g => {
    assert.ok(g.label && g.desc, 'group ' + g.id + ' has a name and a short explanation');
    assert.ok(g.parts.length >= 1);
    g.parts.forEach(p => {
        partKeys.add(g.id + '/' + p.id); panels.add(p.panel);
        assert.ok(html.includes('<section id="' + p.panel + '"'), 'part ' + g.id + '/' + p.id + ' shows an existing panel: ' + p.panel);
        if (p.settings) assert.ok(Array.isArray(layout.SETTINGS_VIEWS[p.settings]), 'its Settings and controls views are named');
        if (p.quick) assert.ok(Array.isArray(layout.QUICK_READS[p.panel]), 'a Quick settings part says what it reads');
    });
    const advanced = g.parts.filter(p => p.advanced);
    if (advanced.length) assert.equal(g.parts[g.parts.length - 1].advanced, true, g.id + ': the Advanced part is the last one');
});
assert.equal(layout.GROUPS.length, 9);
assert.deepEqual(layout.GROUPS.map(g => g.label), ['Launcher & Home', 'Picture & sound', 'Privacy & ads', 'Performance', 'Remote', 'Apps', 'Shards', 'Network & integrations', 'System & maintenance']);

// Each setting once in the list, each in a part that exists; every part but the Overview holds at least one.
const keyOf = e => e.item ? 'item:' + e.item : e.id ? 'id:' + e.id : 'part:' + e.group + '/' + e.part;
const keys = layout.SETTINGS.map(keyOf);
assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], 'no setting is listed twice');
assert.deepEqual(layout.SETTINGS.map(e => e.title).filter((t, i, a) => a.indexOf(t) !== i), [], 'no two settings share a name');
layout.SETTINGS.forEach(e => assert.ok(partKeys.has(e.group + '/' + e.part), keyOf(e) + ' sits in an existing part'));
partKeys.forEach(k => { if (k !== 'launcher-home/overview') assert.ok(layout.SETTINGS.some(e => e.group + '/' + e.part === k), k + ' holds a setting'); });
// Every Quick settings group of quick-settings.js is a setting of the layout (one place each).
quickGroups.forEach(g => assert.ok(layout.SETTINGS.some(e => e.item === g.id), 'Quick settings group ' + g.id + ' has a place'));

// The panel and, for Vetro UI, the view a container sits in, read from the page's markup (panels are siblings, never nested).
function placeOf(id) {
    const at = html.indexOf('id="' + id + '"');
    assert.ok(at >= 0, 'container ' + id + ' is in the page');
    let panel = null, best = -1;
    panels.forEach(p => { const i = html.lastIndexOf('<section id="' + p + '"', at); if (i > best) { best = i; panel = p; } });
    const ui = html.lastIndexOf('id="uiPanel-', at), uiName = ui > best ? /id="uiPanel-(\w+)"/.exec(html.slice(ui))[1] : null;
    return {panel, ui: uiName};
}
function partOfPlace(place) {
    const found = [];
    layout.GROUPS.forEach(g => g.parts.forEach(p => { if (p.panel === place.panel && (!p.ui || p.ui === place.ui)) found.push(g.id + '/' + p.id); }));
    return found;
}

// ---- the page, drawn with a TV that has everything --------------------------------------------------------------------------------
const nodes = {};
const el = id => nodes[id] || (nodes[id] = {id, value: '', hidden: true, textContent: '', innerHTML: '', disabled: false, checked: false, dataset: {}, focus() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => []});
const apps = [];
quickGroups.forEach(g => (g.ids || []).forEach(id => { if (!apps.some(a => a.appId === id)) apps.push({appId: id, packageId: id, name: id, disabled: false, area: 'other', role: 'optional', show: true}); }));
const winIds = ['hbbtv', 'multiscreen', 'ambient', 'telemetry', 'airplay', 'remotesupport', 'delivery', 'wifipresence', 'keyguides', 'tvstoreboot', 'firmware', 'quickboot'];
const wins = {}; winIds.forEach(id => { wins[id] = {status: 'off', running: false}; });
const dock = {installed: true, enabled: true, mode: 'vetro', running: true, entries: [], inputs: [], cards: [], cardChoices: ['tasks', 'audio', 'picture', 'sleep'], maxCards: 3, closeIdleHome: true, openAtPowerOn: false, volumeEdge: 'left', appStore: 'tvstore'};
const answers = {
    '/status': {agent: {connected: true}, mode: 'root', app: {version: '9.9.9'}},
    '/wins': {ts: 1, wins}, '/hbbtv': {value: 19, off: false, canRestore: true}, '/dns': {enabled: false, applied: false, domains: ['ads.example'], resolvers: []},
    '/keep-removed': {enabled: false, packages: [], last: null, history: []}, '/pairing-mode': {enabled: false, mode: 'manual'}, '/sdb-access': {available: true, enabled: false, active: false},
    '/quick/uninstall': {items: []}, '/performance': {on: false, keepOpen: []}, '/factory-test': {active: false},
    '/leftovers': {files: [], packageBytes: 0, storageBefore: {availableBytes: 1}, errors: [], extras: [], extraKinds: {}},
    '/dock': dock, '/tuner': {installed: true, enabled: false, supported: true}, '/input': {devices: [], status: {policy: {mode: 'off'}, events: []}}, '/remap': {rules: []},
    '/plugins': {plugins: []}, '/mqtt': {config: {}, status: {}}, '/tv-settings': {ts: 1, items: [], network: {}, device: {}, scope: ''}, '/inputs': {items: []}, '/restore': {items: [], notes: [], pending: 0}
};
const hashes = [];
const sandbox = {
    document: {getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, body: {classList: {contains: () => false, toggle() {}}}},
    console, setTimeout() { return 1; }, clearTimeout() {}, setInterval() {},
    location: {hash: ''}, history: {replaceState(a, b, h) { hashes.push(h); sandbox.location.hash = h; }},
    fetch: async url => {
        const path = url.split('?')[0];
        const data = path.startsWith('/apps') ? {apps, summary: {total: apps.length}} : answers[path] || {};
        return {ok: true, json: async () => data};
    }
};
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
const tick = (n = 6) => new Promise(r => { let i = 0; (function next() { if (++i > n) r(); else setImmediate(next); })(); });

(async () => {
    await tick();
    assert.equal(sandbox.currentGroup, 'launcher-home', 'the page opens on Launcher & Home');
    for (const k of partKeys) { sandbox.navigate(k); await tick(); }
    sandbox.inventory = apps; sandbox.renderQuick(); sandbox.renderDock(); sandbox.renderTuner(); sandbox.renderUi(); sandbox.renderPairingMode(); sandbox.renderSdbAccess();

    // Where each card was drawn: data-quick-item keys per container.
    const drawn = {};
    Object.keys(nodes).forEach(id => {
        const h = String(nodes[id].innerHTML || '');
        [...h.matchAll(/data-quick-item="([^"]+)"/g)].forEach(m => (drawn[m[1]] = drawn[m[1]] || []).push(id));
    });
    // 1. every setting is drawn exactly once, in its part
    layout.SETTINGS.forEach(e => {
        const where = e.group + '/' + e.part;
        if (e.item) {
            const at = drawn[e.item] || [];
            assert.equal(at.length, 1, e.title + ' (' + e.item + ') is drawn exactly once: ' + at.join(', '));
            assert.ok(partOfPlace(placeOf(at[0])).includes(where), e.title + ' is drawn in ' + where + ', not ' + partOfPlace(placeOf(at[0])).join(' or '));
        } else if (e.id) {
            assert.equal(html.split('id="' + e.id + '"').length - 1, 1, e.title + ' (#' + e.id + ') is in the page once');
            assert.ok(partOfPlace(placeOf(e.id)).includes(where), e.title + ' sits in ' + where);
        }
    });
    // 2. every card the page draws is a setting of the layout (or a row inside one: the Control center's cards, the Overview's rows)
    Object.keys(drawn).forEach(k => {
        if (/^(ui-|card-)/.test(k)) return;
        assert.ok(layout.SETTINGS.some(e => e.item === k), 'the card ' + k + ' has a place in the layout');
        assert.equal(drawn[k].length, 1, 'the card ' + k + ' is drawn once');
    });
    // 3. no switch twice: each switch (its first data attribute and value) appears in one container only
    const switches = {};
    Object.keys(nodes).forEach(id => [...String(nodes[id].innerHTML || '').matchAll(/<input type="checkbox" role="switch" (data-[\w-]+(?:="[^"]*")?)/g)]
        .forEach(m => (switches[m[1]] = switches[m[1]] || []).push(id)));
    Object.keys(switches).forEach(s => assert.equal(switches[s].length, 1, 'the switch ' + s + ' is drawn in one place: ' + switches[s].join(', ')));
    assert.ok(!switches['data-dns-switch'], 'DNS blocking has its one switch on its own page');
    assert.ok(Object.keys(switches).length >= 30, 'the check saw the switches (' + Object.keys(switches).length + ')');
    assert.doesNotMatch(nodes.uiOverview.innerHTML, /role="switch"/, 'the Overview only shows');
    assert.match(nodes.dockPowerOn.innerHTML, /data-dock-power-on/, 'Open at power-on sits above the launcher tabs');

    // ---- old addresses ------------------------------------------------------------------------------------------------------------
    Object.keys(layout.REDIRECTS).forEach(old => {
        const r = layout.resolve(old), [g, p] = layout.REDIRECTS[old].split('/');
        assert.deepEqual([r.group, r.part], [g, p], '#' + old + ' leads to ' + layout.REDIRECTS[old]);
    });
    // What each old place held is at the place it leads to.
    const held = {quick: 'checkUpdate', 'quick/developer': 'downloadDiagnostics', 'quick/privacy': 'quickTracking', 'quick/voice': 'quickVoice', 'quick/memory': 'quickMemory',
        'quick/uninstall': 'quickUninstall', 'quick/experimental': 'quickExperimental', dns: 'dnsEnabled', mqtt: 'mqttEnabled', remote: 'saveRule', dock: 'dockBody', 'vetroui/osd': 'osd', tuner: 'tunerBody'};
    Object.keys(held).forEach(old => assert.ok(partOfPlace(placeOf(held[old])).includes(layout.REDIRECTS[old]), '#' + old + ': ' + held[old] + ' is where it leads'));
    // In the page: an old name opens the new place and the address shows it.
    for (const [old, want, panel] of [['dock', 'launcher-home/launcher', 'vetroui'], ['tuner', 'picture-sound/tuner', 'vetroui'], ['quick', 'system/general', 'q-system'], ['mqtt', 'network/home-assistant', 'mqtt'], ['tvsettings/keys', 'remote/keys', 'tvsettings']]) {
        sandbox.switchPanel(old); await tick();
        assert.equal(sandbox.currentGroup + '/' + sandbox.currentPart, want, old + ' opens ' + want);
        assert.equal(sandbox.currentPanel, panel);
        assert.equal(hashes[hashes.length - 1], '#' + want, 'the address is the new one');
    }
    sandbox.navigate('vetroui/launcher/open-at-power-on'); await tick();
    assert.equal(hashes[hashes.length - 1], '#launcher-home/launcher/open-at-power-on', 'an old address with a setting keeps the setting');
    assert.equal(layout.resolve('<script>'), null, 'an address that is not one is refused');
    assert.equal(layout.resolve('nowhere/at-all'), null);
    sandbox.navigate('nowhere'); assert.equal(sandbox.currentGroup, 'launcher-home', 'an unknown address opens the first page');

    // ---- search ------------------------------------------------------------------------------------------------------------------
    layout.SETTINGS.forEach(e => assert.ok(layout.search(e.title).includes(e), 'the search finds ' + e.title + ' by its name'));
    layout.SETTINGS.forEach(e => assert.ok(layout.search(e.title.toLowerCase().split(/\s+/).slice(-1)[0]).includes(e), 'and by the last word of it: ' + e.title));
    assert.ok(layout.search('arn0').some(e => e.item === 'open-at-power-on') && layout.search('arn0').some(e => e.item === 'custom-launcher'), 'keywords count');
    assert.ok(layout.search('privacy').length >= 6, 'a group name finds what is in it');
    assert.deepEqual(layout.search('   '), []);
    // In the page: typing shows the results as buttons with their place; choosing one opens it.
    el('findSetting').value = 'firmware updates'; sandbox.renderFind();
    assert.equal(el('findResults').hidden, false);
    assert.match(el('findResults').innerHTML, /data-find="system\/advanced\/firmware">Block firmware and software updates<small>System &amp; maintenance · Advanced · Advanced<\/small>/);
    el('findSetting').value = '<img src=x>'; sandbox.renderFind();
    assert.doesNotMatch(el('findResults').innerHTML, /<img/, 'what is typed is never markup');
    el('findSetting').value = 'restore'; sandbox.renderFind();
    const pick = /data-find="([^"]+)"/.exec(el('findResults').innerHTML)[1];
    sandbox.navigate(pick); await tick();
    assert.equal(sandbox.currentGroup + '/' + sandbox.currentPart, 'system/advanced');

    console.log('PASS dashboard layout: ' + layout.SETTINGS.length + ' settings each drawn once in its part, ' + Object.keys(switches).length + ' switches without doubles, ' + Object.keys(layout.REDIRECTS).length + ' old addresses redirected, search finds every setting');
})().catch(e => { console.log('FAIL ' + (e.stack || e)); process.exitCode = 1; });
