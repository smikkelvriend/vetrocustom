'use strict';
// "Update everything" (dashboard.js): checks Vetro, Arn0 and TizenTube together, asks once, updates the apps first and Vetro last
// (it restarts), goes on when one part fails, and keeps what was done for the page that comes back after the restart.
const assert = require('assert').strict, vm = require('vm');
const html = require('../service/dashboard.js')();
const SHA = 'a'.repeat(64);

function run(opts = {}) {
    const nodes = {}, calls = [], session = Object.assign({}, opts.session);
    const el = id => nodes[id] || (nodes[id] = {value: '', checked: false, disabled: false, hidden: true, textContent: '', innerHTML: '', className: '', dataset: {},
        focus() {}, setAttribute() {}, removeAttribute() {}, addEventListener() {}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, style: {}, querySelector: () => null, querySelectorAll: () => []});
    const app = (newer, version) => ({ok: true, installed: true, packageVersion: '1.0.0', applied: null, canGoBack: false, available: {version, newer}});
    const answers = Object.assign({arn0: app(true, '0.6.14'), tizentube: app(true, '2.9.6'), vetro: '0.7.32'}, opts.answers);
    const sandbox = {
        document: {getElementById: el, querySelectorAll: () => [], querySelector: s => /data-nav-group/.test(s) ? null : el('q:' + s), createElement: () => ({setAttribute() {}, remove() {}}),
            body: {classList: {contains: () => false, add() {}, remove() {}}}, hidden: false, addEventListener() {}},
        localStorage: {getItem: () => null, setItem() {}}, sessionStorage: {getItem: k => k in session ? session[k] : null, setItem(k, v) { session[k] = v; }, removeItem(k) { delete session[k]; }},
        setInterval() { return 1; }, setTimeout() { return 1; }, clearTimeout() {}, clearInterval() {}, location: {reload() {}, hash: ''}, addEventListener() {}, confirm: () => true,
        fetch: async (url, o) => {
            const body = o && o.body && o.body[0] === '{' ? JSON.parse(o.body) : null;
            if (o && o.method === 'POST') calls.push(url + (body && body.action ? ' ' + body.action : ''));
            const which = url === '/app-update' ? 'arn0' : url === '/tizentube-update' ? 'tizentube' : null;
            let d = url === '/update' ? {configured: true, source: 'https://updates.test/', version: '0.7.31', shell: 1, pending: null, last: null}
                : url === 'https://updates.test/update-index.json' ? {version: answers.vetro, shell: 1, sha256: SHA, file: 'vetro-update-' + answers.vetro + '.json'}
                : url === '/update/apply' ? (opts.vetroFails ? {ok: false, error: 'No root agent'} : {ok: true}) : which ? answers[which]
                : url.startsWith('/apps') ? {apps: [], summary: {total: 0}} : url === '/remap' ? {rules: []} : url === '/input' ? {devices: [], status: {policy: {mode: 'off'}, events: []}}
                : url.startsWith('/monitor') ? {ts: Date.now(), memory: {}, cpu: {cores: []}, processes: [], network: []} : {};
            if (which && body && body.action === 'apply') d = opts.fails === which ? {ok: false, error: 'The files could not be replaced'} : Object.assign({}, d, {available: {version: d.available.version, newer: false}});
            return {ok: true, json: async () => d, text: async () => JSON.stringify(d)};
        }
    };
    sandbox.window = sandbox;
    vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
    return {sandbox, nodes, calls, session, box: () => nodes.updateAll.innerHTML};
}
const tick = () => new Promise(r => { let i = 0; (function next() { if (++i > 20) r(); else setImmediate(next); })(); });

(async () => {
    let t = run(); await tick();
    assert.match(t.box(), /data-all="check"/);
    assert.doesNotMatch(t.box(), /ask-update/, 'nothing to update before a check');
    await t.sandbox.allAction('check');
    assert.deepEqual(t.calls.filter(c => /update/.test(c)).sort(), ['/app-update check', '/tizentube-update check']);
    assert.match(t.box(), /Update all 3/);
    t.calls.length = 0;
    t.sandbox.allAction('ask-update');
    assert.match(t.box(), /Update Vetro 0\.7\.32, Arn0 Launcher 0\.6\.14, TizenTube 2\.9\.6\?/);
    assert.equal(t.calls.length, 0, 'asks before it changes anything');
    await t.sandbox.allAction('update');
    assert.deepEqual(t.calls, ['/app-update apply', '/tizentube-update apply', '/update/apply'], 'the apps first, Vetro last');
    const kept = JSON.parse(t.session['vetro.updateAll']);
    assert.deepEqual([kept.restart, kept.rows.map(r => r.id + ' ' + r.state)], [true, ['arn0 done', 'tizentube done']]);

    const back = run({session: t.session}); await tick();
    assert.match(back.box(), /Updated to 2\.9\.6[\s\S]*Restart the TV once/, 'the page after the restart says what was done');
    assert.equal('vetro.updateAll' in back.session, false, 'once');
    console.log('PASS update everything: one question, the apps first, Vetro last, the result is kept over the restart');

    t = run({fails: 'arn0'}); await tick();
    await t.sandbox.allAction('check'); t.calls.length = 0; await t.sandbox.allAction('update');
    assert.deepEqual(t.calls, ['/app-update apply', '/tizentube-update apply', '/update/apply'], 'a part that fails does not stop the others');
    assert.match(t.box(), /The files could not be replaced[\s\S]*Not everything was updated/);

    t = run({vetroFails: true}); await tick();
    await t.sandbox.allAction('check'); await t.sandbox.allAction('update');
    assert.match(t.box(), /Not updated: see Software update below/);
    assert.equal('vetro.updateAll' in t.session, false);
    assert.equal(t.nodes.checkUpdate.disabled, false, 'the buttons work again');

    t = run({answers: {vetro: '0.7.31', arn0: {ok: true, installed: false}, tizentube: {ok: true, installed: true, available: {version: '2.9.6', newer: false}}}}); await tick();
    await t.sandbox.allAction('check');
    assert.match(t.box(), /Not installed[\s\S]*Everything is up to date/);
    assert.doesNotMatch(t.box(), /ask-update/);
    console.log('PASS update everything: failures, a missing app and nothing to do');
})().catch(e => { console.error(e); process.exit(1); });
