'use strict';
// Arn0's own settings kept by Vetro (service/app-settings.js): what is kept, who may write it, and what the dashboard may change.
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-arn0s-'));
process.env.VETRO_ARN0_SETTINGS = path.join(dir, 'arn0.json');
process.env.VETRO_ARN0_PHOTOS = path.join(dir, 'photos');
process.env.VETRO_TIZENTUBE_RECENT = path.join(dir, 'recent-videos.json');
process.env.VETRO_AUTH_PATH = path.join(dir, 'auth.json');
const {Arn0Settings, Arn0Photos, PHOTO_MAX, clean} = require('../service/app-settings.js');

// ---- the store
let clock = 1000;
const store = new Arn0Settings({file: path.join(dir, 'one.json'), now: () => clock});
assert.deepEqual(store.read(), {ok: true, saved: false});
assert.throws(() => store.edit({home: [{id: 'a.b'}]}), /has not sent/);
const prefs = {sound: {enabled: false, preset: 'warm'}, wallpaper: {mode: 'rotate', interval: '15m'}, screensaver: {enabled: true, delay: '5m', photoEvery: '75s', dark: '1h'},
    appearance: {clock: '24h', showDate: true, language: 'nl', locale: 'nl-NL', font: 'manrope', names: 'always'},
    weather: {place: "'s-Hertogenbosch", latitude: 51.7, longitude: 5.3, unit: 'celsius', home: true},
    home: [{id: 'xvvl3S1TT1.TizenTubeStandalone', label: 'YouTube', name: 'Tube é', brand: 'youtube'}], inputs: [{hdmi: 2, label: 'PS5', brand: 'playstation', method: 'switch+viewer', hidden: true}]};
assert.deepEqual(store.write(prefs, 'arn0'), {ok: true, saved: true, at: 1000, by: 'arn0', prefs, shown: {}}, 'everything Arn0 has comes back as it was');
assert.deepEqual(clean({home: [{id: '<img>', label: 'x'}, 7, {id: 'ok.App', label: ' a\u0000b ', extra: 1}], inputs: [{hdmi: 9}, {hdmi: 1, label: 5}], sound: {enabled: 'yes'}, __proto__: {a: 1}, exec: 'rm'}),
    {home: [{id: 'ok.App', label: 'ab'}], inputs: [{hdmi: 1, label: 'HDMI 1'}]});
for (const bad of [null, [], 'x', {}, {home: []}, {exec: 1}]) assert.throws(() => store.write(bad, 'arn0'), /No Arn0 settings/);
clock = 500;   // the TV's clock went back
let next = store.edit({at: 1000, home: [{id: 'b.B', label: 'B'}, {id: 'a.A', label: 'A'}], sound: {enabled: true}});
assert.equal(next.at, 1001); assert.equal(next.by, 'dashboard');
assert.deepEqual(next.prefs.home.map(r => r.id), ['b.B', 'a.A']);
assert.equal(next.prefs.sound.enabled, false, 'the dashboard changes the rows only');
assert.deepEqual(next.prefs.inputs, prefs.inputs);
assert.throws(() => store.edit({at: 1000, home: [{id: 'c.C'}]}), /in the meantime/);
assert.throws(() => store.edit({at: 1001, home: []}), /at least one/);
assert.deepEqual(store.edit({at: 1001, inputs: []}).prefs.inputs, []);
fs.writeFileSync(path.join(dir, 'one.json'), '{"at":1,"prefs":');
assert.deepEqual(store.read(), {ok: true, saved: false}, 'a broken file is no copy');

// ---- the owner's photos
const jpg = (n, first) => { const b = Buffer.alloc(n, 7); b[0] = first === undefined ? 0xff : first; b[1] = 0xd8; b[2] = 0xff; return b.toString('base64'); };
let t = 1700000000000;
const photos = new Arn0Photos({dir: path.join(dir, 'own'), now: () => t++});
assert.deepEqual(photos.list(), []);
const first = photos.add(jpg(5000), jpg(500)), second = photos.add(jpg(6000), jpg(600));
assert.deepEqual(photos.list(), [first, second], 'oldest first');
assert.equal(photos.file(first + '.jpg').length, 5000); assert.equal(photos.file(second + '-s.jpg').length, 600);
for (const bad of ['../arn0.json', first, first + '.jpg/..', 'x.jpg', '%2e%2e/' + first + '.jpg']) assert.equal(photos.file(bad), null, bad);
for (const bad of ['../own', '', null, first + '.jpg']) assert.throws(() => photos.remove(bad), /Unknown photo/);
assert.throws(() => photos.add(jpg(5000, 0x89), jpg(500)), /not a JPEG/);
assert.throws(() => photos.add(jpg(1600 * 1024), jpg(500)), /too large/);
assert.throws(() => photos.add('<svg>', jpg(500)), /not readable/);
assert.throws(() => photos.add(jpg(5000)), /not readable/);
fs.writeFileSync(path.join(dir, 'own', 'half12345678.jpg'), 'x');
assert.equal(photos.list().length, 2, 'a photo without its small one is not shown');
photos.remove(first); assert.deepEqual(photos.list(), [second]); photos.remove(first);
while (photos.list().length < PHOTO_MAX) photos.add(jpg(200), jpg(200));
assert.throws(() => photos.add(jpg(200), jpg(200)), /room for/);

// ---- what TizenTube reports: its speed, and the videos that were not finished
{
    const {speed, recent} = require('../service/app-settings.js'), file = path.join(dir, 'speed.json'), file2 = path.join(dir, 'recent.json');
    assert.equal(speed.read(file).value, null);
    speed.write(JSON.stringify({starts: [{total: 9000, service: 1000.4, x: 1}, {service: 5}, null], videos: [1200, 'a', -1], pages: Array(50).fill(300), title: 'x'}), file);
    assert.deepEqual(speed.read(file).value, {videos: [1200], pages: Array(20).fill(300), starts: [{total: 9000, service: 1000}]}, 'times only');
    for (const bad of ['', '{', 'null', '{}', undefined]) assert.throws(() => speed.write(bad, file), /Nothing usable/);
    recent.write(JSON.stringify([{id: 'dQw4w9WgXcQ', title: 'A \u0007title', author: 'B', seconds: 61.5, duration: 600, extra: 1}, {id: '../../x', title: 'x'}, {id: 'dQw4w9WgXcQ'}, null]), file2);
    assert.deepEqual(recent.read(file2).value, [{id: 'dQw4w9WgXcQ', title: 'A title', author: 'B', seconds: 62, duration: 600}]);
    recent.write('[]', file2); assert.deepEqual(recent.read(file2).value, [], 'nothing left is an answer too');
    assert.throws(() => recent.write('{}', file2), /Nothing usable/);
}

// ---- the TV's sleep timer and picture mode, with a TV that keeps them
const tvTest = (async () => {
    const {TvChoices, parseTv} = require('../service/app-settings.js');
    let index = 0, left = 0, mode = 65538, stuck = false, old = false; const sent = [];
    let apps = ['Arn0Lnchr0.Launcher', 'vetrotvapp.app', 'xvvl3S1TT1.TizenTubeStandalone', 'org.tizen.netflix-app', 'org.tizen.menu', 'com.samsung.tv.csfs', '3201907018807', 'org.tizen.netflix-app'];
    const offered = [65536, 65537, 65538, 655360];
    const tv = new TvChoices(cmd => {
        sent.push(cmd);
        let m;
        if ((m = /savetime (\d) && .*time_t (\d+)$/.exec(cmd))) { if (!stuck) { index = +m[1]; left = +m[2]; } return Promise.resolve({stdout: ''}); }
        if ((m = /SetPictureMode ii (\d+) 1$/.exec(cmd))) { if (!stuck) mode = +m[1]; return Promise.resolve({stdout: 'i 0\n'}); }
        if ((m = /^A=(\S+); .*\$L -t \$A; sleep 2; /.exec(cmd))) { if (!stuck) apps = apps.filter(a => a !== m[1]); return Promise.resolve({stdout: ''}); }
        const single = [...cmd.matchAll(/CheckPictureModeByMode i (\d+)/g)].map(x => +x[1]);
        if (single.length) return Promise.resolve({stdout: single.map(i => i === 65541 ? 'x' : 'i ' + (offered.includes(i) ? 1 : 0)).join('\n') + '\n'});
        const ids = /array:int32:([\d,]+) int32:22 /.exec(cmd)[1].split(',').map(Number);
        return Promise.resolve({stdout: `memory/menu/system/time/sleeptimer/savetime, value = ${index} (Int32)\ndb/menu/system/time/sleeptimer/time_t, value = ${left} (String)\n__PICTURE__\nii ${mode} 0\n__MODES__\n` +
            (old ? '   array [\n      int32 1\n   ]\n   int32 -1' : '   array [\n' + ids.map(i => '      int32 ' + (offered.includes(i) ? 1 : 0)).join('\n') + '\n   ]\n   int32 0') + '\n__APPS__\n\t applications status\n' + apps.map((a, i) => `\t ${a} (${i + 100})`).join('\n') + '\n'});
    });
    let now = await tv.read();
    assert.deepEqual(now.sleep, {minutes: 0, left: 0});
    assert.deepEqual(now.picture.map(m => m.name + (m.on ? '*' : '')), ['Dynamic', 'Standard', 'Movie*', 'Filmmaker Mode']);
    assert.equal(sent.length, 1, 'one command');
    old = true; assert.deepEqual(await tv.read(), now, 'a TV that does not take the list is asked per mode'); old = false;
    now = await tv.set({sleep: 60}); assert.deepEqual(now.sleep, {minutes: 60, left: 60});
    now = await tv.set({picture: 655360}); assert.equal(now.picture.find(m => m.on).name, 'Filmmaker Mode');
    now = await tv.set({sleep: 0}); assert.deepEqual(now.sleep, {minutes: 0, left: 0});
    assert.deepEqual(now.running, ['xvvl3S1TT1.TizenTubeStandalone', 'org.tizen.netflix-app', '3201907018807'], 'nothing of the TV, Vetro or Arn0');
    now = await tv.set({close: 'org.tizen.netflix-app'}); assert.equal(now.running.length, 2);
    const before = sent.length;
    for (const bad of [{sleep: 45}, {sleep: '60; reboot'}, {picture: 65541}, {picture: '65536'}, {close: 'org.tizen.menu'}, {close: 'Arn0Lnchr0.Launcher'}, {close: 'x; reboot'}, {}, null]) await assert.rejects(tv.set(bad), /does not offer/);
    assert.ok(sent.slice(before).every(c => !/ set |SetPicture|^A=/.test(c)), 'nothing else reaches the TV');
    stuck = true; await assert.rejects(tv.set({sleep: 30}), /did not keep/); await assert.rejects(tv.set({picture: 65536}), /did not keep/); await assert.rejects(tv.set({close: '3201907018807'}), /did not keep/);
    mode = 65547; assert.deepEqual((await tv.read()).picture, [], 'game mode: nothing to choose');
    mode = 327705; assert.equal((await tv.read()).picture.length, 4, 'the picture of Samsung’s Home: any mode, none ticked');
    const {selfCheck, describeTv, describeSpeed} = require('../service/app-settings.js');
    const rows = await selfCheck([{name: 'a', run: () => 'fine\n now'}, {name: 'b', run: () => Promise.reject(Error('no'))}, {name: 'c', run() { throw Error('worse'); }}, {name: 'd', run: () => new Promise(() => {})}], 50);
    assert.deepEqual(rows.map(r => [r.name, r.ok, r.text]), [['a', true, 'fine now'], ['b', false, 'no'], ['c', false, 'worse'], ['d', false, 'No answer after 0 s']]);
    assert.throws(() => describeTv(parseTv('')), /sleep timer/); assert.throws(() => describeSpeed({at: 0, value: null}), /Nothing measured/);
    assert.match(describeSpeed({at: Date.now() - 6e5, value: {starts: [{total: 9000}, {total: 11000}], videos: [2500], pages: []}}), /^10 min ago, start 10\.0 s \(2\), video 2\.5 s \(1\)$/);
    const {videoIdOf, playOnTv} = require('../service/app-settings.js');
    for (const link of ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=3s', 'm.youtube.com/shorts/dQw4w9WgXcQ', 'A title: more https://youtube.com/live/dQw4w9WgXcQ?x=1', ' dQw4w9WgXcQ '])
        assert.equal(videoIdOf(link), 'dQw4w9WgXcQ', link);
    for (const link of ['', null, 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQQ', "dQw4w9WgXc'", 'https://www.youtube.com/@channel', 'some words here'])
        assert.equal(videoIdOf(link), null, String(link));
    const ran = [], offers = ['away', 'away', 'ok', 'never'];
    await playOnTv('dQw4w9WgXcQ', 'a.B', c => { ran.push(c); return Promise.resolve({exit_code: 0}); }, () => Promise.resolve(offers.shift()), () => Promise.resolve());
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual([ran, offers], [[`/usr/bin/app_launcher -s a.B module '{"args":"v=dQw4w9WgXcQ"}'`], ['never']], 'handed over until its service is there');
    await assert.rejects(playOnTv("x'; reboot", 'a.B', () => assert.fail('must not run')), /not a link/);
    await assert.rejects(playOnTv('dQw4w9WgXcQ', 'a.B', () => Promise.resolve({exit_code: 1}), () => assert.fail('not opened')), /could not be opened/);
    // As a QE43Q7F (Tizen 9) answered on 2026-12-30: 1 for a mode it offers, 2 for one it does not.
    const real = parseTv('memory/menu/system/time/sleeptimer/savetime, value = 0 (Int32)\ndb/menu/system/time/sleeptimer/time_t, value = 0 (String)\n__PICTURE__\nii 65536 0\n__MODES__\n   array [\n' +
        [1, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1, 2].map(n => '      int32 ' + n).join('\n') + '\n   ]\n   int32 0\n__APPS__\n\t appId (PID)\n\t  org.tizen.volume-app (473)\n\t  org.tizen.netflix-app (5014)\n\t  Arn0Lnchr0.Launcher (472)\n');
    assert.deepEqual(real.picture.map(x => x.name + (x.on ? '*' : '')), ['Dynamic*', 'Standard', 'Eco', 'Movie', 'Filmmaker Mode']);
    assert.deepEqual(real.sleep, {minutes: 0, left: 0}); assert.deepEqual(real.running, ['org.tizen.netflix-app']);
    assert.deepEqual(parseTv(''), {ok: true, sleep: null, sleepChoices: [0, 30, 60, 120, 180], picture: [], running: []});
})();

// ---- the routes
(async () => {
    await tvTest;
    const service = require('./service-harness.cjs')(path.resolve(__dirname, '..'));
    const server = http.createServer(service.router);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const request = (method, url, body, origin) => new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : '';
        const req = http.request({host: '127.0.0.1', port: server.address().port, method, path: url,
            headers: Object.assign({'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data)}, origin ? {Origin: origin} : {})}, res => {
            let text = ''; res.on('data', c => { text += c; }); res.on('end', () => { let d = null; try { d = JSON.parse(text); } catch (e) {} resolve({status: res.statusCode, headers: res.headers, d}); });
        });
        req.on('error', reject); req.end(data);
    });
    try {
        const pre = await request('OPTIONS', '/arn0-settings', null, 'null');
        assert.equal(pre.status, 204); assert.equal(pre.headers['access-control-allow-origin'], 'null');
        assert.equal((await request('GET', '/arn0-settings', null, 'null')).d.saved, false);
        const put = await request('POST', '/arn0-settings', {prefs, shown: {home: prefs.home}}, 'null');
        assert.equal(put.status, 200); assert.equal(put.d.by, 'arn0'); assert.deepEqual(put.d.shown, {home: prefs.home});
        assert.deepEqual((await request('GET', '/arn0-settings', null, 'null')).d.prefs, prefs);
        assert.equal((await request('POST', '/arn0-settings', {prefs: {}}, 'null')).status, 400);
        assert.equal((await request('POST', '/arn0-settings', {prefs: {home: [{id: 'a.A', label: 'x'.repeat(70000)}]}}, 'null')).status, 413);
        assert.equal((await request('POST', '/arn0-settings/edit', {inputs: []}, 'http://127.0.0.1:' + server.address().port)).d.by, 'dashboard');
        const loaded = await request('POST', '/arn0-settings/load', {prefs: {sound: {enabled: true}, exec: 1}});
        assert.equal(loaded.d.by, 'dashboard'); assert.deepEqual(loaded.d.prefs, {sound: {enabled: true}}, 'a loaded file replaces everything');
        const check = await request('GET', '/self-check');
        assert.equal(check.status, 200); assert.equal(check.d.rows.length, 12);
        assert.match(JSON.stringify(check), /Pairing code/);
        assert.equal(check.d.rows.find(r => r.name === 'Settings from Arn0').ok, true);
        assert.ok(check.d.rows.every(r => typeof r.ok === 'boolean' && r.text), 'every part says something');
        const added = await request('POST', '/arn0-photos', {action: 'add', photo: jpg(1400 * 1024), thumb: jpg(500)});
        assert.equal(added.status, 200); assert.equal(added.d.photos.length, 1);
        assert.deepEqual((await request('GET', '/arn0-settings', null, 'null')).d.photos, added.d.photos, 'Arn0 hears of it with its settings');
        const shown = await request('GET', '/arn0-photos/' + added.d.photos[0] + '.jpg');
        assert.equal(shown.headers['content-type'], 'image/jpeg'); assert.equal(shown.headers['content-length'], String(1400 * 1024));
        assert.equal((await request('GET', '/arn0-photos/..%2farn0.json')).status, 404);
        assert.equal((await request('POST', '/arn0-photos', {action: 'x'})).status, 400);
        assert.deepEqual((await request('POST', '/arn0-photos', {action: 'remove', id: added.d.photos[0]})).d.photos, []);
        // The gate on a real TV (the harness above has none, so it lets everything through).
        const auth = require('../service/auth.js');
        const gate = (method, url, origin, ip) => { let code = 200; const res = {writeHead(c) { code = c; }, end() {}};
            auth.gate({method, url, socket: {remoteAddress: ip || '127.0.0.1'}, headers: Object.assign({host: '127.0.0.1:8099'}, origin ? {origin} : {})}, res, url, {}); return code; };
        assert.equal(gate('POST', '/arn0-settings', 'null'), 200, 'Arn0');
        assert.equal(gate('POST', '/arn0-tv', 'null'), 200); assert.equal(gate('POST', '/arn0-tv', 'null', '192.168.1.9'), 403); assert.equal(gate('POST', '/arn0-tv', 'http://evil.example'), 403);
        assert.equal(gate('POST', '/arn0-settings', 'null', '192.168.1.9'), 403, 'only from the TV itself');
        assert.equal(gate('POST', '/arn0-settings', 'http://evil.example'), 403);
        assert.equal(gate('POST', '/arn0-settings/edit', 'null'), 403, 'a page on the TV cannot pass for the dashboard');
        assert.equal(gate('POST', '/arn0-settings/edit', 'http://127.0.0.1:8099'), 200);
        assert.equal(gate('GET', '/arn0-photos/abcdefgh1.jpg'), 200, 'a picture in Arn0 is asked for without an origin');
        assert.equal(gate('POST', '/arn0-photos', 'null'), 403);
        assert.equal(fs.existsSync(process.env.VETRO_AUTH_PATH + '.tv'), false, 'Arn0 cannot show a code: seeing it does not turn pairing on');
        auth.setPairingEnabled(true);
        assert.equal(gate('POST', '/arn0-settings', 'null'), 200, 'with pairing on as well');
        assert.equal(gate('GET', '/arn0-settings', undefined, '192.168.1.9'), 401);
        assert.equal(gate('POST', '/arn0-settings/edit', 'null'), 401);
        assert.equal(gate('GET', '/arn0-photos/abcdefgh1.jpg', undefined, '192.168.1.9'), 401);
        assert.equal(gate('GET', '/arn0-photos/abcdefgh1.jpg'), 200);
        console.log('PASS Arn0 settings: kept field by field, changed by Arn0 and the dashboard only, and a dashboard change is recognised');
    } finally { server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
