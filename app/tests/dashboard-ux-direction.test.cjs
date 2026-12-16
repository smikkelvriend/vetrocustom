'use strict';
const assert = require('assert').strict, vm = require('vm');
const html = require('../service/dashboard.js')();
const nodes = {};
let focused = null;
const el = id => nodes[id] || (nodes[id] = {id, value: '', hidden: true, textContent: '', innerHTML: '', disabled: false, focus() { focused = id; }});
const calls = [], keydowns = [];
let failRow = false, failCards = false;
let dock = {installed: true, enabled: true, running: true, mode: 'vetro', busy: false, error: null, apps: null, log: '', cards: ['tasks', 'audio'], cardChoices: ['tasks', 'audio', 'picture', 'sleep'], maxCards: 4,
    entries: [{key: 'app:a', slug: 'a', label: 'Alpha', appId: 'a'}, {key: 'app:b', slug: 'b', label: 'Beta', appId: 'b'}, {key: 'app:c', slug: 'c', label: 'Gamma', appId: 'c'}, {slug: 'settings', label: 'Settings', system: true}],
    allApps: [{key: 'app:a', slug: 'a', label: 'Alpha'}], allAppsHidden: [{key: 'app:b', slug: 'b', label: 'Beta'}]};
const sandbox = {document: {getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener(type, fn) { if (type === 'keydown') keydowns.push(fn); }}, console, setTimeout() { return 1; }, clearTimeout() {}, setInterval() {},
    fetch: async (url, opts) => {
        const body = opts && opts.body ? JSON.parse(opts.body) : null;
        calls.push({url, body});
        let data = {};
        if (url === '/dock' && body) {
            if (body.action === 'row' && failRow) return {ok: false, status: 500, json: async () => ({error: 'The TV did not answer'})};
            if (body.action === 'cards' && failCards) return {ok: false, status: 500, json: async () => ({error: 'The TV did not answer'})};
            if (body.action === 'row') dock = Object.assign({}, dock, {entries: body.row.map(k => dock.entries.find(e => e.key === k)).concat(dock.entries.filter(e => e.system))});
            if (body.action === 'cards') dock = Object.assign({}, dock, {cards: body.cards});
            data = dock;
        } else if (url === '/dock') data = dock;
        else if (url.startsWith('/apps')) data = {apps: [], summary: {total: 0}};
        else if (url === '/input') data = {devices: [], status: {policy: {mode: 'off'}, events: []}};
        else if (url === '/remap') data = {rules: []};
        else if (url === '/dns') data = {enabled: false, applied: false, domains: [], resolvers: []};
        return {ok: true, json: async () => data};
    }};
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
const tick = async (n) => { for (let i = 0; i < (n || 6); i++) await new Promise(r => setImmediate(r)); };
const click = ds => el('dock').onclick({target: {closest: () => ({dataset: ds})}});
const tabClick = ds => el('dock').onclick({target: {closest: () => ({dataset: ds, getAttribute: a => a === 'role' ? 'tab' : null})}});

(async () => {
    await tick();
    assert.match(html, /<div id="dockTabs" class="tabs subtabs" role="tablist" aria-label="Launcher">/, 'still a tablist, styled as a segmented control');
    assert.match(html, /\.tabs\.subtabs\{flex-wrap:wrap;[^}]*background:var\(--surface\);border:1px solid var\(--border\);border-radius:var\(--r\)\}/, 'sub-tabs: a segmented box with existing tokens, wrapping on a phone');
    assert.match(html, /\.tabs\.subtabs button\[aria-selected=true\],\.tabs\.subtabs button\[aria-selected=true\]:hover\{background:var\(--accent-soft\);color:var\(--accent\)\}/);
    assert.match(html, /@media\(pointer:fine\)\{\.tabs\.subtabs button,/, 'with a mouse they line up like the other segmented controls');
    assert.match(html, /id="dtab-settings" data-dock-tab="settings" aria-controls="dockSettings"[^>]*>Home and sources<\/button>/, 'a concrete name, same id and panel');
    assert.match(html, />Row<span id="dtab-row-draft" class="tab-draft" hidden>Unsaved<\/span><\/button>/);
    assert.match(html, />Control center<span id="dtab-cards-draft" class="tab-draft" hidden>Unsaved<\/span><\/button>/);
    assert.doesNotMatch(html, /mask-image/, 'no mask over the tab names on a phone');
    assert.match(html, /@media \(max-width:620px\)\{\.tabs:not\(\.subtabs\)\{margin-inline:calc\(-1 \* var\(--s4\)\);padding-inline:var\(--s4\);scroll-padding-inline:var\(--s5\);background:[^}]*local[^}]*scroll\}\}/, 'main tab rows run to the screen edge with scroll shadows');
    // This fork: upstream's General is System & maintenance (dashboard-layout.js). General holds the everyday parts in this order; what is
    // hard to undo (Samsung updates, Restore the TV, Remove Vetro) sits apart in its Advanced part; Extra performance mode and Quick boot
    // are in Performance only.
    const section = id => { const a = html.indexOf('<section id="' + id + '"'); return html.slice(a, html.indexOf('\n', a)); };
    const general = section('q-system'), advanced = section('q-system-advanced');
    const inOrder = (h, list, name) => { const order = list.map(x => h.indexOf(x)); order.forEach((i, n) => assert.ok(i > 0 && (n === 0 || i > order[n - 1]), name + ' order at ' + n)); };
    inOrder(general, ['Software update</h2>', 'Arn0 Launcher update</h2>', 'Settings file</h2>', 'Diagnostic report</h2>', 'Pairing</h2>'], 'General');
    inOrder(advanced, ['Samsung updates</h2>', 'Restore the TV</h2>', 'Remove Vetro</h2>'], 'Advanced');
    assert.match(advanced, /Changes here are hard to undo or stop Vetro from working\./);
    assert.doesNotMatch(general + advanced, /data-perf-switch|data-win-switch="quickboot"/, 'no control is moved or doubled');
    assert.match(section('q-performance'), /id="quickExperimental"/, 'Extra performance mode and Quick boot: in Performance');
    assert.match(html, /id="quickControl"><p class="section-note">Reading the TV…<\/p><\/div>/);
    focused = null;
    sandbox.quickClick({target: {dataset: {}, closest: () => ({dataset: {quickGoto: 'experimental'}})}});
    assert.equal(sandbox.quickTab, 'q-performance'); assert.equal(sandbox.currentGroup + '/' + sandbox.currentPart, 'performance/background'); assert.equal(focused, 'gtab-background');
    sandbox.renderBackup();
    assert.match(el('quickBackup').innerHTML, />Export settings file<\/button>/); assert.match(el('quickBackup').innerHTML, /<span>Import settings file<\/span>/);
    assert.match(el('quickBackup').innerHTML, /nothing changes until you apply it/);
    console.log('PASS segmented sub-tabs, Home and sources, General by purpose, no tab mask');

    sandbox.switchPanel('dock'); await tick();
    assert.equal(sandbox.dockTab, 'row');
    assert.match(el('dockRow').innerHTML, /<button data-dock-tab="settings">Change Home<\/button>/);
    focused = null; click({dockTab: 'settings'});
    assert.equal(sandbox.dockTab, 'settings'); assert.equal(el('dockRow').hidden, true);
    assert.equal(focused, 'dtab-settings', 'the focus goes to the Home and sources tab, not to the page');
    focused = null; tabClick({dockTab: 'row'});
    assert.equal(sandbox.dockTab, 'row'); assert.equal(focused, null, 'a click on a tab leaves the focus where the click put it');
    focused = null; click({dockTab: 'vetro'});
    assert.equal(sandbox.dockTab, 'settings', '0.7.5 aliases still land on Home and sources'); assert.equal(focused, 'dtab-settings');
    sandbox.showUiTab('overview');
    focused = null; el('uiOverview').onclick({target: {closest: () => ({dataset: {uiOpen: 'launcher', dockOpen: 'cards'}})}});
    assert.equal(sandbox.uiTab, 'launcher'); assert.equal(sandbox.dockTab, 'cards'); assert.equal(focused, 'dtab-cards');
    focused = null; el('uiOverview').onclick({target: {closest: () => ({dataset: {uiOpen: 'osd'}})}});
    assert.equal(focused, 'utab-osd');
    sandbox.showUiTab('launcher'); sandbox.showDockTab('settings');
    const page = el('dockSettings').innerHTML;
    assert.match(page, /^<div class="stack"><p class="ui-lead">Choose what Home opens/);
    assert.ok(page.indexOf('Troubleshooting and advanced settings') > page.indexOf('id="setBehaviourTitle"') && page.indexOf('Troubleshooting and advanced settings') < page.indexOf('id="setTroubleTitle"'), 'troubleshooting and Samsung Home sit apart, after the normal choices');
    assert.match(page, /Leave Samsung Home enabled\./);
    assert.doesNotMatch(html, /Custom launcher tab/, 'no reference to a tab that no longer exists');
    console.log('PASS Change Home and the Overview links focus the tab they open');

    sandbox.showDockTab('row');
    const rowMark = () => el('dtab-row-draft').hidden === false;
    assert.equal(rowMark(), false);
    assert.match(el('dockRow').innerHTML, /The bar<\/h2><p class="section-note">Each switch applies at once\.<\/p>/);
    sandbox.rowSel = 'source:hdmi1';
    const inputPanel = sandbox.tilePanelMarkup(dock, ['source:hdmi1', 'app:a'], {}, '', '');
    assert.match(inputPanel, /Only the shortcut is removed from the row\./);
    assert.doesNotMatch(inputPanel, /leaves the app installed/);
    click({rowSelect: 'app:a'});
    assert.match(el('dockRow').innerHTML, /Removing the tile leaves the app installed and does not change its visibility in All apps\./);
    click({rowStep: '1'});
    assert.equal(rowMark(), true, 'a moved tile marks Row as unsaved');
    assert.match(el('dockRow').innerHTML, /Unsaved changes to this row\. Switches apply immediately\./);
    click({rowStep: '-1'});
    assert.equal(rowMark(), false, 'back to the saved order: nothing unsaved');
    assert.doesNotMatch(el('dockRow').innerHTML, /Unsaved changes to this row/);
    click({rowStep: '1'}); assert.equal(rowMark(), true);
    click({rowCancel: ''}); assert.equal(rowMark(), false, 'Cancel clears the mark');
    click({rowOut: ''}); assert.equal(rowMark(), true, 'a tile taken out marks Row as unsaved');
    failRow = true; await click({rowSave: ''}); await tick();
    assert.ok(calls.some(c => c.body && c.body.action === 'row'), 'Save row was sent');
    assert.equal(rowMark(), true, 'a failed save keeps the mark and the draft');
    failRow = false; await click({rowSave: ''}); await tick();
    assert.equal(rowMark(), false, 'a save that works clears the mark');
    assert.equal(sandbox.rowDraft, null);
    console.log('PASS Row: unsaved mark on its tab, cleared by Cancel, the saved order or a working save, kept on failure');

    sandbox.showDockTab('cards');
    const cardMark = () => el('dtab-cards-draft').hidden === false;
    assert.equal(cardMark(), false);
    click({dockSlot: 'tasks'}); click({dockSlot: 'audio'});
    assert.equal(cardMark(), true, 'a new card order marks Control center as unsaved');
    assert.match(el('dockCards').innerHTML, /Unsaved card order\. Card switches apply immediately\./);
    click({dockSlot: 'audio'}); click({dockSlot: 'tasks'});
    assert.equal(cardMark(), false, 'the saved order again: nothing unsaved');
    click({dockSlot: 'tasks'}); click({dockSlot: 'audio'}); assert.equal(cardMark(), true);
    click({dockCardsCancel: ''}); assert.equal(cardMark(), false, 'Cancel clears the mark');
    click({dockSlot: 'tasks'}); click({dockSlot: 'audio'});
    failCards = true; await click({dockCardsApply: ''}); await tick();
    assert.equal(cardMark(), true, 'a failed Apply order keeps the mark');
    failCards = false; await click({dockCardsApply: ''}); await tick();
    assert.equal(cardMark(), false, 'an Apply order that works clears the mark');
    console.log('PASS Control center: unsaved order marked on its tab with the same rules');

    sandbox.showDockTab('apps');
    const apps = el('dockApps').innerHTML;
    assert.doesNotMatch(html, /\.ap-item\s+\.switch\s*>\s*span\s*\{[^}]*display:\s*none/, 'the app visibility state remains visible');
    assert.match(apps, /aria-label="Show Alpha in All apps"><span>Shown<\/span>/); assert.match(apps, /aria-label="Show Beta in All apps"><span>Hidden<\/span>/);
    assert.match(apps, /To disable or uninstall it, go to Quick settings/);
    assert.match(sandbox.switchMarkup('data-x', true, false, 'X'), /<span>On<\/span>/, 'other switches keep On and Off');
    console.log('PASS All apps says Shown or Hidden');

    const list = {scrollWidth: 838, clientWidth: 343, scrollLeft: 0, getBoundingClientRect: () => ({left: 16, right: 359})};
    const far = {parentNode: list, getBoundingClientRect: () => ({left: 600 - list.scrollLeft, right: 700 - list.scrollLeft})};
    sandbox.revealTab(far);
    assert.equal(list.scrollLeft, 365, 'the tab ends 24 px inside the row');
    const near = {parentNode: list, getBoundingClientRect: () => ({left: 100 - list.scrollLeft + 365, right: 160 - list.scrollLeft + 365})};
    sandbox.revealTab(near); assert.equal(list.scrollLeft, 365, 'a tab already in view does not move the row');
    const fits = {scrollWidth: 300, clientWidth: 343, scrollLeft: 0};
    sandbox.revealTab({parentNode: fits, getBoundingClientRect: () => ({left: 900, right: 990})}); assert.equal(fits.scrollLeft, 0, 'a row that fits never scrolls');
    list.scrollLeft = 0;
    let clicked = 0, keyFocus = null;
    const tabs = [0, 1].map(i => ({i, getAttribute: a => a === 'role' ? 'tab' : null, parentNode: null, focus() { keyFocus = i; }, click() { clicked++; }, getBoundingClientRect: () => i === 1 ? {left: 600 - list.scrollLeft, right: 700 - list.scrollLeft} : {left: 16, right: 80}}));
    list.querySelectorAll = () => tabs; tabs.forEach(t => { t.parentNode = list; });
    const tabKeys = keydowns.filter(fn => String(fn).includes("!=='tab'"));
    assert.equal(tabKeys.length, 1, 'one keyboard handler serves every tab row');
    tabKeys[0]({key: 'ArrowRight', target: tabs[0], preventDefault() {}});
    assert.equal(keyFocus, 1); assert.equal(clicked, 1); assert.equal(list.scrollLeft, 365, 'ArrowRight shows the tab it moves to');
    console.log('PASS selected tabs scroll into their row, from clicks, links and the keyboard');
})().catch(e => { console.error(e); process.exit(1); });
