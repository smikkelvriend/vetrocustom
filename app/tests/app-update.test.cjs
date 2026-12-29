'use strict';
// Arn0 Launcher updates from this repository (service/app-update.js): signed bundles, the file swap in a real shell against a
// fake installed app folder, what is never replaced (config.xml, js/config.local.js), a failed check, and Go back.
const assert = require('assert').strict, fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const {AppUpdater, verifyBundle, buildBundle, okPath} = require('../service/app-update.js');

const ID = 'Arn0Lnchr0.Launcher';
const keys = crypto.generateKeyPairSync('rsa', {modulusLength: 2048});
const priv = keys.privateKey.export({type: 'pkcs8', format: 'pem'}), pub = keys.publicKey.export({type: 'spki', format: 'pem'});
const other = crypto.generateKeyPairSync('rsa', {modulusLength: 2048}).privateKey.export({type: 'pkcs8', format: 'pem'});
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vetro-appupdate-'));
const put = (dir, files) => Object.keys(files).forEach(n => { fs.mkdirSync(path.dirname(path.join(dir, n)), {recursive: true}); fs.writeFileSync(path.join(dir, n), files[n]); });
const read = (dir, n) => { try { return fs.readFileSync(path.join(dir, n), 'utf8'); } catch (e) { return null; } };

// What paths an update may carry
['index.html', 'icon.png', 'js/home.js', 'css/style.css', 'img/tiles/youtube.svg', 'fonts/manrope.woff2'].forEach(n => assert.ok(okPath(n), n));
['config.xml', 'js/config.local.js', '../x', 'js/../config.xml', 'native/Control.cs', 'author-signature.xml', '/etc/passwd', 'js/a b.js'].forEach(n => assert.ok(!okPath(n), 'refused: ' + n));

// The release side: a folder becomes a signed bundle; config.xml, config.local.js and dot files stay out.
const src = path.join(tmp, 'src');
put(src, {'index.html': '<html>v2</html>', 'config.xml': '<widget version="0.6.12"><tizen:application id="Arn0Lnchr0.Launcher"/></widget>',
    'js/home.js': 'home v2', 'js/new.js': 'brand new', 'js/config.local.js': 'OWNER SETTINGS FROM THE BUILD', 'css/style.css': 'css v2', '.DS_Store': 'x'});
const raw = buildBundle(src, ID, '0.6.13', priv);
const parsed = verifyBundle(raw, pub, ID);
assert.deepEqual(Object.keys(parsed.files).sort(), ['css/style.css', 'index.html', 'js/home.js', 'js/new.js']);
assert.throws(() => verifyBundle(raw, pub, 'Other12345.App'), /not for Other12345\.App/);
assert.throws(() => verifyBundle(buildBundle(src, ID, '0.6.13', other), pub, ID), /not signed/);
const tampered = JSON.parse(raw); tampered.files['js/home.js'] = Buffer.from('evil').toString('base64');
assert.throws(() => verifyBundle(JSON.stringify(tampered), pub, ID), /does not match the signed manifest/);
const extra = JSON.parse(raw); extra.files['js/extra.js'] = 'eA==';
assert.throws(() => verifyBundle(JSON.stringify(extra), pub, ID), /not listed/);
assert.throws(() => verifyBundle(JSON.stringify({format: 'vetro-update', v: 1, manifest: '{}', signature: '', files: {}}), pub, ID), /Not an Arn0 update/, 'a Vetro bundle is not an Arn0 one');

// The TV side, in a real shell: the installed folder is the second of the places looked at.
const installed = path.join(tmp, 'apps', 'Arn0Lnchr0', 'res', 'wgt'), work = path.join(tmp, 'work');
put(installed, {'index.html': '<html>v1</html>', 'config.xml': '<?xml version="1.0" encoding="UTF-8"?>\n<widget xmlns="http://www.w3.org/ns/widgets"\n        id="http://arn0.tv/launcher" version="0.6.12" viewmodes="maximized">\n    <tizen:application id="Arn0Lnchr0.Launcher" package="Arn0Lnchr0" required_version="3.0"/>\n</widget>\n',
    'js/home.js': 'home v1', 'js/config.local.js': 'MY WEATHER', 'css/style.css': 'css v1', 'js/old.js': 'stays'});
fs.chmodSync(path.join(installed, 'js/home.js'), 0o640);
const sh = cmd => { try { return {exit_code: 0, stdout: cp.execFileSync('sh', ['-c', cmd], {stdio: ['ignore', 'pipe', 'pipe']}).toString(), stderr: ''}; } catch (e) { return {exit_code: e.status, stdout: String(e.stdout || ''), stderr: String(e.stderr || '')}; } };
const index = {version: '0.6.13', file: 'arn0-update-0.6.13.json', sha256: crypto.createHash('sha256').update(raw).digest('hex'), size: Buffer.byteLength(raw)};
let published = {'arn0/update-index.json': JSON.stringify(index), 'arn0/arn0-update-0.6.13.json': raw};
const fetched = [];
const fetchText = (source, name) => { fetched.push(source + name); return published[name] !== undefined ? Promise.resolve(published[name]) : Promise.reject(new Error('404')); };
const make = () => new AppUpdater({execute: async c => sh(c), publicKey: pub, workDir: work, appId: ID, installDirs: [path.join(tmp, 'nowhere', 'res', 'wgt'), installed],
    source: 'https://raw.githubusercontent.com/owner/repo/updates/', fetchText});

(async () => {
    let u = make();
    let st = await u.status();
    assert.deepEqual([st.installed, st.packageVersion, st.applied, st.canGoBack], [true, '0.6.12', null, false]);
    const c = await u.check();
    assert.deepEqual([c.version, c.newer], ['0.6.13', true]);
    assert.equal(fetched[0], 'https://raw.githubusercontent.com/owner/repo/updates/arn0/update-index.json', 'the list is read from the arn0 folder of the updates');
    const r = await u.apply();
    assert.equal(r.ok, true);
    assert.equal(read(installed, 'index.html'), '<html>v2</html>');
    assert.equal(read(installed, 'js/home.js'), 'home v2');
    assert.equal(read(installed, 'js/new.js'), 'brand new', 'a new file is added');
    assert.equal(read(installed, 'js/config.local.js'), 'MY WEATHER', 'the owner’s per-TV settings are never replaced');
    assert.match(read(installed, 'config.xml'), /0\.6\.12/, 'config.xml is never replaced');
    assert.equal(read(installed, 'js/old.js'), 'stays', 'a file the update does not name stays');
    assert.equal(fs.statSync(path.join(installed, 'js/home.js')).mode & 0o777, 0o640, 'written in place: the mode stays');
    assert.ok(!fs.existsSync(path.join(work, 'staging')), 'the staged files are removed');
    st = await make().status();
    assert.deepEqual([st.applied.version, st.applied.sha256, st.canGoBack], ['0.6.13', index.sha256, true]);
    assert.equal((await make().check()).newer, false, 'the bundle applied last is not offered again');

    // The app installed again from an older package, over the update: the record of the update and the files kept for Go back no
    // longer count, and the update is offered again.
    const updated = read(installed, 'js/home.js');
    fs.writeFileSync(path.join(installed, 'js/home.js'), 'home from an older package');
    st = await make().status();
    assert.deepEqual([st.applied, st.canGoBack, st.packageVersion], [null, false, '0.6.12']);
    assert.equal((await make().check()).newer, true, 'offered again');
    await assert.rejects(make().rollback(), /installed again/);
    assert.equal(read(installed, 'js/home.js'), 'home from an older package', 'nothing was put back over it');
    fs.writeFileSync(path.join(installed, 'js/home.js'), updated);
    // A record from before 0.7.32 has no checksum: it counts as before.
    const record = path.join(work, 'applied.json'), full = fs.readFileSync(record, 'utf8');
    fs.writeFileSync(record, JSON.stringify({version: '0.6.13', sha256: index.sha256, at: 1}));
    assert.equal((await make().status()).applied.version, '0.6.13');
    fs.writeFileSync(record, full);

    // A download that does not match the list is refused before anything is written
    published['arn0/arn0-update-0.6.13.json'] = raw.replace('v2', 'v3');
    published['arn0/update-index.json'] = JSON.stringify(Object.assign({}, index, {sha256: 'a'.repeat(64)}));
    await assert.rejects(make().apply(), /does not match the update list/);
    assert.equal(read(installed, 'index.html'), '<html>v2</html>');

    // Go back: the replaced files return, the added one goes, the record of the update goes
    u = make();
    await u.rollback();
    assert.equal(read(installed, 'index.html'), '<html>v1</html>');
    assert.equal(read(installed, 'js/home.js'), 'home v1');
    assert.equal(read(installed, 'js/new.js'), null, 'the file the update added is removed');
    assert.equal(read(installed, 'js/config.local.js'), 'MY WEATHER');
    st = await make().status();
    assert.deepEqual([st.applied, st.canGoBack], [null, false]);
    await assert.rejects(make().rollback(), /no previous version/);

    // No app installed: said, nothing written
    const none = new AppUpdater({execute: async c => sh(c), publicKey: pub, workDir: path.join(tmp, 'w2'), appId: ID, installDirs: [path.join(tmp, 'nowhere')], source: 'x/', fetchText});
    assert.equal((await none.status()).installed, false);
    published = {'arn0/update-index.json': JSON.stringify(index), 'arn0/arn0-update-0.6.13.json': raw};
    await assert.rejects(none.apply(), /could not be replaced: Arn0Lnchr0\.Launcher is not installed/);
    assert.throws(() => new AppUpdater({appId: ID, workDir: '/w', installDirs: ["/x'; reboot"]}), /Unsafe/);

    // The service: the route answers and the release tooling signs an Arn0 bundle
    const main = fs.readFileSync(path.join(__dirname, '..', 'service', 'main.js'), 'utf8');
    assert.match(main, /'\/app-update'/);
    const rel = fs.readFileSync(path.join(__dirname, '..', '..', 'rooting', 'release.cjs'), 'utf8');
    assert.match(rel, /command === 'arn0'/);
    // The version as the workflow reads it from Arn0's own config.xml (its <widget> tag spans lines)
    const {CONFIG_VERSION_RE} = require('../service/app-update.js');
    assert.equal(CONFIG_VERSION_RE.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'arn0', 'src', 'config.xml'), 'utf8'))[1], '0.6.14');
    console.log('PASS Arn0 updates: signed bundle, real-shell swap that keeps config.xml and config.local.js, refused downloads, Go back');
})().catch(e => { console.log('FAIL ' + (e.stack || e)); process.exitCode = 1; });
