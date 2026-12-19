'use strict';
// TizenTube updates from this repository (service/app-update.js with spec 'tizentube'): only the start page, icons and the
// service bundle may be replaced, Arn0 and TizenTube bundles are not interchangeable, the swap runs in a real shell against a
// fake installed TizenTubeOld folder read from the tizentube/ folder of the updates, and both the app and its service are closed.
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const {AppUpdater, verifyBundle, buildBundle, okPath, SPECS} = require('../service/app-update.js');

const ID = 'xvvl3S1TT1.TizenTubeStandalone', SERVICE = 'xvvl3S1TT1.StandaloneService';
const keys = crypto.generateKeyPairSync('rsa', {modulusLength: 2048});
const priv = keys.privateKey.export({type: 'pkcs8', format: 'pem'}), pub = keys.publicKey.export({type: 'spki', format: 'pem'});
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-ttupdate-'));
const put = (dir, files) => Object.keys(files).forEach(n => { fs.mkdirSync(path.dirname(path.join(dir, n)), {recursive: true}); fs.writeFileSync(path.join(dir, n), files[n]); });
const read = (dir, n) => { try { return fs.readFileSync(path.join(dir, n), 'utf8'); } catch (e) { return null; } };

assert.ok(SPECS.tizentube && SPECS.arn0, 'both specs are exported');
['index.html', 'icon.png', 'icon_16b9.png', 'service/dist/index.js', 'service/dist/userScript.js'].forEach(n => assert.ok(okPath(n, 'tizentube'), n));
['config.xml', 'js/home.js', 'service/index.js', 'service/dist/other.js', '../index.html', 'service/dist/../../config.xml', 'author-signature.xml'].forEach(n => assert.ok(!okPath(n, 'tizentube'), 'refused: ' + n));
assert.ok(okPath('js/home.js') && !okPath('service/dist/index.js'), 'the Arn0 rules are unchanged');

// The release side: only the allowed files go in; config.xml and anything else stay out.
const src = path.join(tmp, 'src');
put(src, {'index.html': '<html>tt v2</html>', 'config.xml': '<widget version="2.5.0"/>', 'icon.png': 'png', 'service/dist/index.js': 'service v2',
    'service/dist/userScript.js': 'userscript v2', 'service/dist/extra.map': 'no', 'README.md': 'no'});
const raw = buildBundle(src, ID, '2.5.0', priv, 'tizentube');
const parsed = verifyBundle(raw, pub, ID, 'tizentube');
assert.deepEqual(Object.keys(parsed.files).sort(), ['icon.png', 'index.html', 'service/dist/index.js', 'service/dist/userScript.js']);
assert.throws(() => verifyBundle(raw, pub, ID), /Not an Arn0 update/, 'a TizenTube bundle is not an Arn0 one');
const arn0Src = path.join(tmp, 'arn0'); put(arn0Src, {'index.html': 'arn0'});
assert.throws(() => verifyBundle(buildBundle(arn0Src, ID, '0.6.13', priv), pub, ID, 'tizentube'), /Not a TizenTube update/, 'an Arn0 bundle is not a TizenTube one');
const sneaky = JSON.parse(raw), man = JSON.parse(sneaky.manifest);
man.files['config.xml'] = man.files['index.html']; sneaky.manifest = JSON.stringify(man);
sneaky.signature = crypto.sign('sha256', Buffer.from(sneaky.manifest), priv).toString('base64'); sneaky.files['config.xml'] = sneaky.files['index.html'];
assert.throws(() => verifyBundle(JSON.stringify(sneaky), pub, ID, 'tizentube'), /config\.xml|not allowed|may not/i, 'even a signed config.xml is refused');

// The TV side, in a real shell
const installed = path.join(tmp, 'apps', 'xvvl3S1TT1', 'res', 'wgt'), work = path.join(tmp, 'work');
put(installed, {'index.html': '<html>tt v1</html>', 'config.xml': '<widget version="2.1.1"><tizen:application id="xvvl3S1TT1.TizenTubeStandalone" package="xvvl3S1TT1"/></widget>',
    'icon.png': 'png', 'service/dist/index.js': 'service v1', 'service/service.json': 'stays'});
const commands = [];
const sh = cmd => { commands.push(cmd); try { return {exit_code: 0, stdout: cp.execFileSync('sh', ['-c', cmd], {stdio: ['ignore', 'pipe', 'pipe']}).toString(), stderr: ''}; } catch (e) { return {exit_code: e.status, stdout: String(e.stdout || ''), stderr: String(e.stderr || '')}; } };
const index = {version: '2.5.0', file: 'tizentube-update-2.5.0.json', sha256: crypto.createHash('sha256').update(raw).digest('hex'), size: Buffer.byteLength(raw)};
const published = {'tizentube/update-index.json': JSON.stringify(index), 'tizentube/tizentube-update-2.5.0.json': raw};
const fetched = [];
const fetchText = (source, name) => { fetched.push(name); return published[name] !== undefined ? Promise.resolve(published[name]) : Promise.reject(new Error('404')); };
const make = () => new AppUpdater({execute: async c => sh(c), publicKey: pub, workDir: work, appId: ID, spec: 'tizentube', stopIds: [SERVICE],
    installDirs: [path.join(tmp, 'nowhere', 'res', 'wgt'), installed], source: 'https://raw.githubusercontent.com/owner/repo/updates/', fetchText});
assert.throws(() => new AppUpdater({execute: async () => ({}), publicKey: pub, workDir: work, appId: ID, spec: 'tizentube', stopIds: ['bad id; rm -rf /'],
    installDirs: [installed], source: 'https://x/', fetchText}), /./, 'a stop id that is not an app id is refused');

(async () => {
    let st = await make().status();
    assert.deepEqual([st.installed, st.packageVersion, st.app, st.name], [true, '2.1.1', 'tizentube', 'TizenTube']);
    const c = await make().check();
    assert.deepEqual([c.version, c.newer], ['2.5.0', true]);
    assert.equal(fetched[0], 'tizentube/update-index.json', 'the list is read from the tizentube folder of the updates');
    commands.length = 0;
    const r = await make().apply();
    assert.equal(r.ok, true);
    assert.match(r.note || '', /TizenTube/);
    assert.ok(fetched.indexOf('tizentube/tizentube-update-2.5.0.json') >= 0, 'the bundle comes from the tizentube folder');
    assert.equal(read(installed, 'index.html'), '<html>tt v2</html>');
    assert.equal(read(installed, 'service/dist/index.js'), 'service v2');
    assert.equal(read(installed, 'service/dist/userScript.js'), 'userscript v2', 'the bundled userscript is added');
    assert.match(read(installed, 'config.xml'), /2\.1\.1/, 'config.xml is never replaced');
    assert.equal(read(installed, 'service/service.json'), 'stays');
    const all = commands.join('\n');
    assert.ok(all.indexOf(ID) >= 0 && all.indexOf(SERVICE) >= 0, 'both the app and its service are closed');
    st = await make().status();
    assert.deepEqual([st.applied.version, st.canGoBack], ['2.5.0', true]);

    await make().rollback();
    assert.equal(read(installed, 'index.html'), '<html>tt v1</html>');
    assert.equal(read(installed, 'service/dist/index.js'), 'service v1');
    assert.equal(read(installed, 'service/dist/userScript.js'), null, 'the file the update added is removed');

    // The service and the release script are wired up
    const main = fs.readFileSync(path.join(__dirname, '..', 'service', 'main.js'), 'utf8');
    assert.match(main, /spec: 'tizentube'/);
    assert.match(main, /\/tizentube-update/);
    const release = fs.readFileSync(path.join(__dirname, '..', '..', 'rooting', 'release.cjs'), 'utf8');
    assert.match(release, /tizentube/);
    const dash = fs.readFileSync(path.join(__dirname, '..', 'service', 'dashboard.js'), 'utf8');
    assert.match(dash, /id="tizentubeUpdate"/);
    assert.match(dash, /tizentube:loadTizenTubeUpdate/);
    fs.rmSync(tmp, {recursive: true, force: true});
    console.log('tizentube update: ok');
})().catch(e => { console.error(e); process.exit(1); });

// Every command the updater sends must be within the root agent's limit (it refuses a longer one with "invalid command timeout").
{
    const limit = Number(/MAX_COMMAND_TIMEOUT_MS = (\d+)/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'rooting', 'service', 'root-agent.js'), 'utf8'))[1]);
    const src = fs.readFileSync(path.join(__dirname, '..', 'service', 'app-update.js'), 'utf8');
    const used = [...src.matchAll(/execute\([^;]*?,\s*(\d+)\)/g)].map(m => Number(m[1]));
    assert.ok(used.length >= 3, 'the updater’s commands are found');
    used.forEach(ms => assert.ok(ms <= limit, 'command timeout ' + ms + ' ms is over the root agent’s ' + limit + ' ms'));
}

// Not yet applied by Vetro: the same version as installed (from the release) is not offered, a later one is; a translation in a
// folder the installed app does not have yet is put in place, and Go back takes it away again.
(async () => {
    const t2 = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-ttupdate2-'));
    const inst = path.join(t2, 'apps', 'xvvl3S1TT1', 'res', 'wgt'), wd = path.join(t2, 'work'), src2 = path.join(t2, 'src');
    put(inst, {'index.html': 'v1', 'config.xml': '<widget version="2.6.0"><tizen:application id="xvvl3S1TT1.TizenTubeStandalone" package="xvvl3S1TT1"/></widget>', 'service/dist/index.js': 'svc v1'});
    put(src2, {'index.html': 'v2', 'service/dist/index.js': 'svc v2', 'service/dist/lang/nl.json': '{"common":{"back":"Terug"}}', 'service/dist/lang/../../x.json': 'no'});
    const run = cmd => { try { return {exit_code: 0, stdout: cp.execFileSync('sh', ['-c', cmd], {stdio: ['ignore', 'pipe', 'pipe']}).toString(), stderr: ''}; } catch (e) { return {exit_code: e.status, stdout: String(e.stdout || ''), stderr: String(e.stderr || '')}; } };
    const publish = version => {
        const b = buildBundle(src2, ID, version, priv, 'tizentube');
        return {['tizentube/update-index.json']: JSON.stringify({version, file: 'tizentube-update-' + version + '.json', sha256: crypto.createHash('sha256').update(b).digest('hex'), size: Buffer.byteLength(b)}),
            ['tizentube/tizentube-update-' + version + '.json']: b};
    };
    let pub2 = publish('2.6.0');
    const mk = () => new AppUpdater({execute: async c => run(c), publicKey: pub, workDir: wd, appId: ID, spec: 'tizentube', stopIds: [SERVICE], installDirs: [inst],
        source: 'https://x/', fetchText: (s, n) => pub2[n] !== undefined ? Promise.resolve(pub2[n]) : Promise.reject(new Error('404'))});
    assert.equal((await mk().check()).newer, false, 'the version already installed is not offered');
    pub2 = publish('2.6.1');
    assert.equal((await mk().check()).newer, true, 'a later version is offered');
    assert.equal((await mk().apply()).ok, true);
    assert.equal(read(inst, 'service/dist/lang/nl.json'), '{"common":{"back":"Terug"}}', 'a translation in a new folder is put in place');
    assert.equal(read(inst, 'service/dist/index.js'), 'svc v2');
    assert.equal((await mk().check()).newer, false, 'the applied bundle is not offered again');
    await mk().rollback();
    assert.equal(read(inst, 'service/dist/lang/nl.json'), null, 'Go back removes the added translation');
    assert.equal(read(inst, 'service/dist/index.js'), 'svc v1');
    fs.rmSync(t2, {recursive: true, force: true});
    console.log('tizentube update (versions, translations): ok');
})().catch(e => { console.error(e); process.exit(1); });
