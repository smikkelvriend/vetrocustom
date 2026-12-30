'use strict';
// Update everything from the TV (service/app-update.js): order, one at a time, a failure does not stop the rest, no needless requests.
const assert = require('assert').strict, os = require('os'), fs = require('fs'), path = require('path');
process.env.VETRO_AUTH_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-upd-')), 'auth.json');
const {UpdateAll} = require('../service/app-update.js');
(async () => {
    let clock = 1e6, log = [], state = {a: 'newer', b: 'newer', c: 'newer'}, fail = {};
    const part = id => ({id, name: id.toUpperCase(),
        check: () => { log.push('check ' + id); if (fail[id] === 'check') throw new Error('away'); return Promise.resolve({state: state[id], version: '1.0.1'}); },
        apply: () => { log.push('apply ' + id); if (fail[id] === 'apply') return Promise.reject(new Error('no space')); state[id] = 'same'; return Promise.resolve(); }});
    const all = new UpdateAll({version: '0.9.0', now: () => clock, parts: [part('a'), part('b'), part('c')]});
    assert.deepEqual(all.status(), {ok: true, version: '0.9.0', running: false, checkedAt: 0, parts: []});
    await assert.rejects(all.apply(), /no update/);
    assert.equal(all.status().running, false);
    const [one, two] = await Promise.all([all.check(), all.check()]);
    assert.deepEqual(one, two); assert.deepEqual(log, ['check a', 'check b', 'check c'], 'two askers, one check');
    await all.check(); assert.equal(log.length, 3, 'a recent check is answered again');
    await all.check(true); assert.equal(log.length, 6);
    clock += 11 * 60000; await all.check(); assert.equal(log.length, 9);

    log = []; fail = {a: 'apply'};
    const started = await all.apply();
    assert.equal(started.running, true);
    assert.equal((await all.apply()).running, true, 'asking twice starts it once');
    assert.equal((await all.check(true)).running, true, 'no check halfway');
    await all.done;
    assert.deepEqual(log, ['apply a', 'apply b', 'apply c']);
    assert.deepEqual(all.status().parts.map(p => [p.id, p.state, p.error]), [['a', 'failed', 'no space'], ['b', 'updated', undefined], ['c', 'updated', undefined]]);
    log = []; fail = {b: 'check'};
    const next = await all.check();
    assert.deepEqual(next.parts.map(p => p.state), ['newer', 'failed', 'same']); assert.equal(next.checkedAt, 0, 'after a failure it asks again');
    await all.apply(); await all.done;
    assert.deepEqual(log.slice(3), ['apply a'], 'only what is newer');

    const auth = require('../service/auth.js');
    const gate = (origin, ip) => { let code = 200; const res = {writeHead(c) { code = c; }, end() {}};
        auth.gate({method: 'POST', url: '/updates', socket: {remoteAddress: ip || '127.0.0.1'}, headers: Object.assign({host: '127.0.0.1:8099'}, origin ? {origin} : {})}, res, '/updates', {}); return code; };
    assert.equal(gate('null'), 200, 'Arn0'); assert.notEqual(gate('https://example.com'), 200);
    console.log('PASS updates from the TV: order, once, a failed part does not stop the rest, recent checks reused');
})().catch(e => { console.error(e); process.exit(1); });
