'use strict';
// Launcher & Home > Arn0 Home (dashboard.js): the Home row and consoles of Arn0, changed on a phone and sent to the TV with Save.
const assert = require('assert').strict, vm = require('vm');
const html = require('../service/dashboard.js')();


const nodes = {}, posts = [];
const el = id => nodes[id] || (nodes[id] = {value: '', checked: false, disabled: false, hidden: true, textContent: '', innerHTML: '', className: '', dataset: {},
    focus() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, style: {}, querySelector: () => null, querySelectorAll: () => []});
let answer = {ok: true, saved: false};
const sandbox = {
    document: {getElementById: el, querySelectorAll: () => [], querySelector: s => /data-nav-group|data-ah/.test(s) ? null : el('q:' + s), createElement: () => ({setAttribute() {}, remove() {}}),
        body: {classList: {contains: () => false, add() {}, remove() {}}}, hidden: false, addEventListener() {}},
    localStorage: {getItem: () => null, setItem() {}}, setInterval() { return 1; }, setTimeout() { return 1; }, clearTimeout() {}, clearInterval() {}, location: {reload() {}, hash: ''}, addEventListener() {}, confirm: () => true,
    fetch: async (url, o) => {
        let d = {}, ok = true;
        if (url === '/arn0-settings') d = answer;
        else if (url === '/arn0-settings/edit') { const p = JSON.parse(o.body); posts.push(p); if (p.at !== answer.at) { ok = false; d = {ok: false, error: 'Arn0 changed on the TV in the meantime. Read it again.'}; } else d = answer = {ok: true, saved: true, at: p.at + 1, by: 'dashboard', prefs: {home: p.home, inputs: p.inputs}, shown: {}}; }
        else if (url.startsWith('/apps')) d = {apps: [{appId: 'a.A', name: 'YouTube', show: true}, {appId: 'p.P', name: 'Plex <b>', show: true}, {appId: 'h.H', name: 'Hidden', show: false}, {appId: 'Arn0Lnchr0.Launcher', name: 'Arn0', show: true}], summary: {total: 4}};
        else if (url === '/remap') d = {rules: []}; else if (url === '/input') d = {devices: [], status: {policy: {mode: 'off'}, events: []}};
        else if (url.startsWith('/monitor')) d = {ts: Date.now(), memory: {}, cpu: {cores: []}, processes: [], network: []};
        return {ok, status: ok ? 200 : 400, json: async () => JSON.parse(JSON.stringify(d)), text: async () => JSON.stringify(d)};
    }
};
sandbox.window = sandbox;
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
const box = () => nodes.arn0Home.innerHTML;
const act = (ah, ahList, ahI) => sandbox.ahAction({dataset: {ah, ahList, ahI: String(ahI)}});
const names = () => (box().match(/<input type="text" value="[^"]*"/g) || []).map(x => x.slice(26, -1));

(async () => {
    await new Promise(r => setTimeout(r, 50));
    await sandbox.loadApps();
    await sandbox.loadArn0Home();
    assert.match(box(), /has not sent its settings yet/);
    answer = {ok: true, saved: true, at: 5, by: 'arn0', prefs: {sound: {enabled: true}}, shown: {home: [{id: 'a.A', label: 'YouTube'}, {id: 'b.B', label: 'Spotify'}], inputs: [{hdmi: 1, label: 'Switch'}]}};
    await sandbox.loadArn0Home();
    assert.deepEqual(names(), ['YouTube', 'Spotify', 'Switch'], 'Arn0 never changed: what it shows now');
    assert.match(box(), /data-ah="save" disabled/);
    act('down', 'home', 0);
    act('add'); assert.match(box(), /<option value="p\.P">Plex &lt;b&gt;<\/option>/); assert.doesNotMatch(box(), /value="(a\.A|h\.H|Arn0Lnchr0\.Launcher)"/, 'only apps that can be added');
    nodes.ahApp.value = 'p.P'; act('add-app');
    act('add-input'); act('hide', 'inputs', 0);
    const drawn = box();
    sandbox.ahInput({dataset: {ahName: '1', ahList: 'home'}, value: ' Films '});
    sandbox.ahInput({dataset: {ahPort: '1'}, value: '3'});
    assert.equal(box(), drawn, 'typing does not draw the page again, so the press on Save is not lost');
    assert.equal(posts.length, 0, 'nothing is sent before Save');
    await sandbox.loadArn0Home(); assert.equal(box(), drawn, 'a read in the background keeps the changes');
    await act('save');
    assert.deepEqual(JSON.parse(JSON.stringify(posts[0])), {at: 5, home: [{id: 'b.B', label: 'Spotify'}, {id: 'a.A', label: 'YouTube', name: 'Films'}, {id: 'p.P', label: 'Plex <b>'}], inputs: [{hdmi: 1, label: 'Switch', hidden: true}, {hdmi: 3, label: 'HDMI 2'}]});
    assert.match(box(), /Saved\. Arn0 shows it/);
    sandbox.ahInput({dataset: {ahName: '1', ahList: 'home'}, value: ''});
    answer.at = 99; await act('save').catch(() => {});
    assert.match(box(), /in the meantime/); assert.equal('name' in posts[1].home[1], false, 'an empty name is the own name again');
    await act('reload');
    act('remove', 'home', 0); act('remove', 'home', 0); act('remove', 'home', 0);
    assert.equal(names().filter(n => n === 'Plex &lt;b&gt;').length, 1, 'the last app stays');
    console.log('PASS Arn0 Home in the dashboard: order, names, add, remove, consoles, and only Save sends');
})().catch(e => { console.error(e); process.exit(1); });
