'use strict';
// Updates of another installed web app from this repository's `updates` branch: Arn0 Launcher (the custom launcher), whose source
// is in arn0/ and whose signed bundle the release workflow publishes as arn0/update-index.json and arn0/arn0-update-<version>.json,
// and TizenTube (source in tizentube/, published as tizentube/update-index.json and tizentube/tizentube-update-<version>.json).
// Each app has a spec (SPECS below): its own bundle format, folder and the files an update may carry.
// ES5 on purpose (Node 4.4 on the TV).
//
// The same idea as Vetro's own updater (updater.js): the bundle's manifest is signed with this fork's update key (update-key.js),
// every file is checked against it, and the root agent swaps the files in the app's installed folder. It is a separate format
// ('arn0-update'), so a Vetro bundle is never taken for an Arn0 one or the other way round.
// - Only the app's web files can be replaced: index.html, icon.png, js/, css/, img/, fonts/, audio/. Never config.xml (the package's
//   own declaration) and never js/config.local.js (the owner's per-TV settings). The app's saved settings (localStorage) stay.
// - An existing file is rewritten in place (cat into it), so it keeps its owner, mode and SMACK label; a new file starts as a copy of
//   the app's index.html (same owner, mode and label) before its content is written.
// - The files replaced are saved first; "Go back" puts them back and removes the files the update added. A copy that fails half way
//   puts back what it had replaced at once.
// - The app is closed after an update (app_launcher -k), so its next start loads the new files.
// - The app can be installed again with its package, over an update. applied.json then speaks of files that are no longer there: it
//   carries a checksum of the page and the scripts the update wrote (fingerprint), and status() leaves out a record that does not match.
// Not yet tried on a TV: whether the TV's web runtime runs swapped files of an app is known only for Vetro's own (UPDATING.md).
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var FORMAT = 'arn0-update';
var SHA256_RE = /^[0-9a-f]{64}$/;
var VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
var APP_ID_RE = /^[A-Za-z0-9]{10}\.[A-Za-z0-9_-]{1,50}$/;
var SAFE_RE = /^[A-Za-z0-9_.\/-]+$/;
var ALLOWED = /^(?:index\.html|icon\.png|(?:js|css|img|fonts|audio)\/[A-Za-z0-9_.\/-]+)$/;
var NEVER = /^(?:js\/config\.local\.js|config\.xml)$/;
// The apps this updater knows. TizenTube (the owner's fixed TizenTubeOld, package xvvl3S1TT1): its start page, icons and its
// background service (the proxy with the startup fixes and the bundled userscript with the player bar fix). Never config.xml.
var SPECS = {
    arn0: {format: FORMAT, folder: 'arn0', name: 'Arn0 Launcher', notOne: 'Not an Arn0 update', allowed: ALLOWED, never: NEVER},
    tizentube: {format: 'tizentube-update', folder: 'tizentube', name: 'TizenTube', notOne: 'Not a TizenTube update',
        allowed: /^(?:index\.html|icon\.png|icon_16b9\.png|service\/dist\/(?:index|userScript)\.js|service\/dist\/lang\/[a-z]{2,8}\.json)$/, never: /^config\.xml$/}
};
function specOf(spec) { var s = typeof spec === 'object' && spec ? spec : SPECS[spec || 'arn0']; if (!s) throw fail('Unknown app update: ' + spec); return s; }
var MAX_FILES = 400;
var MAX_BYTES = 12 * 1024 * 1024;
var CONFIG_VERSION_RE = /<widget\b[^>]*\bversion="(\d{1,4}\.\d{1,4}\.\d{1,4})"/;

function fail(message, code) { var e = new Error(message); if (code) e.code = code; return e; }
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function sq(s) { if (!SAFE_RE.test(s)) throw fail('Unsafe path'); return "'" + s + "'"; }
function okPath(n, spec) {
    var sp = specOf(spec);
    return typeof n === 'string' && SAFE_RE.test(n) && sp.allowed.test(n) && !sp.never.test(n) && !n.split('/').some(function (s) { return s === '' || s === '.' || s === '..'; });
}
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } }
function mkdirp(dir) { if (fs.existsSync(dir)) return; mkdirp(path.dirname(dir)); fs.mkdirSync(dir); }
function rmrf(p) {
    var st; try { st = fs.lstatSync(p); } catch (e) { return; }
    if (st.isDirectory()) { fs.readdirSync(p).forEach(function (n) { rmrf(path.join(p, n)); }); fs.rmdirSync(p); } else fs.unlinkSync(p);
}

// The bundle: { format: 'arn0-update', v: 1, manifest: '<JSON text>', signature: '<base64>', files: { path: '<base64>' } }
// The manifest: { format, v, appId, version, files: { path: { sha256, size } } }, signed (RSA-SHA256) with the update key.
function verifyBundle(raw, publicKey, appId, spec) {
    var sp = specOf(spec);
    if (!publicKey) throw fail('This build has no update signing key', 'no-key');
    var b;
    try { b = JSON.parse(raw); } catch (e) { throw fail('Not an update (invalid JSON)'); }
    if (!b || b.format !== sp.format || b.v !== 1 || typeof b.manifest !== 'string' || typeof b.signature !== 'string' || !b.files || typeof b.files !== 'object') throw fail(sp.notOne);
    var signed = false;
    try { var v = crypto.createVerify('RSA-SHA256'); v.update(b.manifest, 'utf8'); signed = v.verify(publicKey, b.signature, 'base64'); } catch (e) { signed = false; }
    if (!signed) throw fail('The update is not signed with this Vetro\u2019s update key', 'bad-signature');
    var m;
    try { m = JSON.parse(b.manifest); } catch (e) { throw fail('Invalid manifest'); }
    if (!m || m.format !== sp.format || m.v !== 1 || m.appId !== appId || !VERSION_RE.test(m.version) || !m.files || typeof m.files !== 'object') throw fail('The update is not for ' + appId);
    var names = Object.keys(m.files), files = {}, total = 0;
    if (!names.length || names.length > MAX_FILES) throw fail('Invalid manifest: file count');
    names.forEach(function (n) {
        if (!okPath(n, sp)) throw fail('Path not allowed in an update: ' + n);
        var meta = m.files[n], text = b.files[n];
        if (!meta || !SHA256_RE.test(meta.sha256) || typeof text !== 'string') throw fail('File missing from the update: ' + n);
        var buf = Buffer.from(text, 'base64');
        total += buf.length;
        if (total > MAX_BYTES) throw fail('The update is too large');
        if (buf.length !== meta.size || sha256(buf) !== meta.sha256) throw fail('File does not match the signed manifest: ' + n, 'bad-hash');
        files[n] = buf;
    });
    Object.keys(b.files).forEach(function (n) { if (!m.files[n]) throw fail('File not listed in the signed manifest: ' + n); });
    return {manifest: m, files: files};
}

// Builds a bundle from an app folder (release side, rooting/release.cjs arn0): every allowed file under it.
function buildBundle(dir, appId, version, privatePem, spec) {
    var sp = specOf(spec), files = {}, list = {};
    (function walk(rel) {
        fs.readdirSync(path.join(dir, rel)).sort().forEach(function (name) {
            var r = rel ? rel + '/' + name : name;
            if (name.charAt(0) === '.') return;
            if (fs.statSync(path.join(dir, r)).isDirectory()) return walk(r);
            if (!okPath(r, sp)) return;
            var data = fs.readFileSync(path.join(dir, r));
            list[r] = {sha256: sha256(data), size: data.length};
            files[r] = data.toString('base64');
        });
    })('');
    var manifest = JSON.stringify({format: sp.format, v: 1, appId: appId, version: version, files: list});
    var signer = crypto.createSign('RSA-SHA256');
    signer.update(manifest, 'utf8');
    return JSON.stringify({format: sp.format, v: 1, manifest: manifest, signature: signer.sign(privatePem, 'base64'), files: files});
}

// opts: execute(cmd, ms) (the root agent), publicKey, workDir (written by the service, read by root), installDirs (where the app's
// res/wgt folder may be: the first one whose config.xml names the app is it), appId, source (folder URL of the updates, ending in /),
// fetchText(source, name, max), spec ('arn0' by default, or 'tizentube'), stopIds (other app ids to close after a swap, e.g. the
// app's own background service).
function AppUpdater(opts) {
    this.spec = specOf(opts.spec);
    this.stopIds = opts.stopIds || [];
    this.execute = opts.execute;
    this.publicKey = opts.publicKey;
    this.workDir = opts.workDir;
    this.installDirs = opts.installDirs || [];
    this.appId = opts.appId;
    this.source = opts.source || null;
    this.fetchText = opts.fetchText;
    this.busy = false;
    this.lastCheck = null;
    if (!APP_ID_RE.test(this.appId || '') || !this.stopIds.every(function (x) { return APP_ID_RE.test(x); }) || !SAFE_RE.test(this.workDir || '') || !this.installDirs.length || !this.installDirs.every(function (d) { return SAFE_RE.test(d); })) throw fail('Unsafe app update settings');
}
// The files the fingerprint covers: the page and every script, what differs between two versions. Not the pictures (megabytes).
function printed(names) { return names.filter(function (n) { return /\.(?:html|js)$/.test(n); }).sort(); }
// applied.json, unless what is installed now is not what it says (`out`: the output of status(), null when it could not be read).
AppUpdater.prototype.applied = function (out) {
    var a = readJson(this._file('applied.json'));
    if (!a || !a.fingerprint || !out) return a;   // written before 0.7.32, or the TV did not answer: as it was
    var m = /^fingerprint=([0-9a-f]{64})$/m.exec(out);
    return m && m[1] !== a.fingerprint ? null : a;
};
// Shell lines that set I to the app's installed folder, or stop with exit 2 when none of the places holds it.
AppUpdater.prototype.findLines = function (orElse) {
    var id = this.appId;
    return 'I=; for c in ' + this.installDirs.map(sq).join(' ') + '; do if [ -f "$c/config.xml" ] && grep -q \'id="' + id + '"\' "$c/config.xml"; then I="$c"; break; fi; done; ' +
        '[ -n "$I" ] || { ' + (orElse || 'echo "' + id + ' is not installed" >&2; exit 2;') + ' }';
};
AppUpdater.prototype._file = function (n) { return path.join(this.workDir, n); };

// What is installed: whether the app's folder is there and is that app's, the version its config.xml says, and what an update applied.
AppUpdater.prototype.status = function () {
    var self = this;
    var line = this.findLines('echo installed=0; exit 0;') + '; echo installed=1; ' +
        'tr "\\n" " " < "$I/config.xml" | sed -n \'s/.*<widget[^>]*version="\\([0-9.]*\\)".*/version=\\1/p\' | head -n 1';   // the <widget> tag spans lines
    var last = readJson(this._file('applied.json')), files = last && last.fingerprint && Array.isArray(last.printed) ? last.printed.filter(function (n) { return okPath(n, self.spec); }) : [];
    if (files.length) line += '; echo; echo "fingerprint=$(cd "$I" && cat ' + files.map(sq).join(' ') + ' 2>/dev/null | sha256sum | cut -d" " -f1)"';
    return Promise.resolve(typeof this.execute === 'function' ? this.execute(line, 8000) : null).then(function (r) {
        var out = r && !r.exit_code && !r.timed_out ? String(r.stdout || '') : null;
        var version = out && /^version=(\d{1,4}\.\d{1,4}\.\d{1,4})$/m.exec(out);
        var backup = readJson(self._file('backup.json')), applied = self.applied(out);
        self.lastApplied = applied;
        if (!applied && last) backup = null;   // the files kept for "Go back" are older than what is installed now
        return {app: self.spec.folder, name: self.spec.name, appId: self.appId, installed: out === null ? null : /^installed=1$/m.test(out), packageVersion: version ? version[1] : null,
            applied: applied, canGoBack: !!(backup && backup.files), busy: self.busy,
            configured: !!(self.source && self.publicKey), available: self.lastCheck};
    }, function () {
        return {app: self.spec.folder, name: self.spec.name, appId: self.appId, installed: null, packageVersion: null, applied: readJson(self._file('applied.json')), canGoBack: false, busy: self.busy,
            configured: !!(self.source && self.publicKey), available: self.lastCheck};
    });
};

// Compares two x.y.z versions: -1, 0 or 1 (null when either is not one).
function compareVersions(a, b) {
    var x = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(a || ''), y = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(b || '');
    if (!x || !y) return null;
    for (var i = 1; i <= 3; i++) if (+x[i] !== +y[i]) return +x[i] < +y[i] ? -1 : 1;
    return 0;
}

// The published index: {version, file, sha256, size}. `newer` when it is not the bundle applied last; when no bundle was applied
// yet, only when it is a later version than the installed package (the same version installed from the release is not offered).
AppUpdater.prototype.check = function () {
    var self = this;
    if (!this.source) return Promise.reject(fail('No update address is set'));
    var folder = this.spec.folder, fileRe = new RegExp('^' + folder + '-update-\\d{1,4}\\.\\d{1,4}\\.\\d{1,4}\\.json$');
    return this.fetchText(this.source, folder + '/update-index.json', 64 * 1024).then(function (text) {
        var ix;
        try { ix = JSON.parse(text); } catch (e) { throw fail('The update list is not valid'); }
        if (!ix || !VERSION_RE.test(ix.version) || !SHA256_RE.test(ix.sha256) || !fileRe.test(ix.file) || !(ix.size > 0 && ix.size <= MAX_BYTES * 2)) throw fail('The update list is not valid');
        self._lastIndex = ix;
        return self.status().then(function (st) {
            if (st && st.applied) return st.applied.sha256 !== ix.sha256;
            var order = compareVersions(ix.version, st && st.packageVersion);
            return order === null || order > 0;
        });
    }).then(function (newer) {
        var ix = self._lastIndex;
        self.lastCheck = {version: ix.version, file: ix.file, sha256: ix.sha256, size: ix.size, newer: !!newer, at: Date.now()};
        return self.lastCheck;
    });
};

// Downloads the bundle the index names, checks it, and swaps the files.
AppUpdater.prototype.apply = function () {
    var self = this;
    if (this.busy) return Promise.reject(fail('An update is already in progress', 'busy'));
    this.busy = true;
    var ix, parsed;
    return this.check().then(function (c) {
        ix = c;
        return self.fetchText(self.source, self.spec.folder + '/' + ix.file, MAX_BYTES * 2);
    }).then(function (raw) {
        if (sha256(Buffer.from(raw, 'utf8')) !== ix.sha256) throw fail('The downloaded update does not match the update list', 'bad-hash');
        parsed = verifyBundle(raw, self.publicKey, self.appId, self.spec);
        var names = Object.keys(parsed.files).sort(), staging = self._file('staging');
        mkdirp(self.workDir);
        rmrf(staging);
        names.forEach(function (n) { mkdirp(path.dirname(path.join(staging, n))); fs.writeFileSync(path.join(staging, n), parsed.files[n]); });
        var hashes = {};
        names.forEach(function (n) { hashes[n] = sha256(parsed.files[n]); });
        var previous = self.lastApplied || null, prints = printed(names), sum = crypto.createHash('sha256');
        prints.forEach(function (n) { sum.update(parsed.files[n]); });
        fs.writeFileSync(self._file('applied.json.next'), JSON.stringify({version: parsed.manifest.version, sha256: ix.sha256, at: Date.now(), fingerprint: sum.digest('hex'), printed: prints}));
        fs.writeFileSync(self._file('previous.json.next'), JSON.stringify(previous || null));
        return self.execute(self.applyScript(names, hashes), 120000);
    }).then(function (r) {
        if (!r || r.exit_code !== 0 || r.timed_out) throw fail('The files could not be replaced' + (r && r.stderr ? ': ' + String(r.stderr).trim().slice(0, 200) : ''), 'apply-failed');
        self.lastCheck = Object.assign({}, ix, {newer: false});
        return {ok: true, version: parsed.manifest.version, files: Object.keys(parsed.files).length, note: self.spec.name + ' was updated; it starts with the new files the next time it opens'};
    }).then(function (res) { self.busy = false; return res; }, function (e) { self.busy = false; throw e; });
};

// The root script. Every name passed okPath and every hash is hex, so nothing in the list needs quoting or can expand.
AppUpdater.prototype.stopLines = function () {
    return [this.appId].concat(this.stopIds).map(function (id) { return '/usr/bin/app_launcher -k ' + id + ' >/dev/null 2>&1 || true'; }).join('\n');
};
AppUpdater.prototype.applyScript = function (names, hashes) {
    var W = sq(this.workDir), sp = this.spec;
    var list = names.map(function (n) {
        if (!okPath(n, sp) || !SHA256_RE.test(hashes[n] || '')) throw fail('Bad file in the update: ' + n);
        return hashes[n] + ' ' + n;
    });
    return [
 'set -e', 'W=' + W, 'S="$W/staging"', 'B="$W/backup"',
        this.findLines(),
        "L='" + list.join('\n') + "'",
        'set -f',
        // 1. every staged file is still what the signed manifest says
        'set -- $L; while [ $# -ge 2 ]; do h=$1; n=$2; shift 2; [ "$(sha256sum "$S/$n" | cut -d" " -f1)" = "$h" ] || { echo "staged file changed: $n" >&2; exit 3; }; done',
        // 2. the files that are there are saved, the new ones listed
        'rm -rf "$B"; mkdir -p "$B"; : > "$W/added.next"',
        'set -- $L; while [ $# -ge 2 ]; do n=$2; shift 2; case "$n" in */*) d="${n%/*}" ;; *) d=. ;; esac; ' +
            'if [ -f "$I/$n" ]; then mkdir -p "$B/$d"; cp -p "$I/$n" "$B/$n"; else echo "$n" >> "$W/added.next"; fi; done',
        // 3. written in place (owner, mode and label stay); a new file starts as a copy of index.html (its owner, mode and label)
        'f=0',
        'set -- $L; while [ $# -ge 2 ]; do n=$2; shift 2; case "$n" in */*) d="${n%/*}" ;; *) d=. ;; esac; ' +
            'if [ ! -f "$I/$n" ]; then mkdir -p "$I/$d" && { cp -p --preserve=all "$I/index.html" "$I/$n" 2>/dev/null || cp -p "$I/index.html" "$I/$n"; } || { f=1; break; }; fi; ' +
            'cat "$S/$n" > "$I/$n" || { f=1; break; }; done',
        'if [ "$f" = 1 ]; then',
        '  set -- $L; while [ $# -ge 2 ]; do n=$2; shift 2; if [ -f "$B/$n" ]; then cat "$B/$n" > "$I/$n" || :; elif grep -qx "$n" "$W/added.next"; then rm -f "$I/$n" || :; fi; done',
        '  echo "copy failed: the previous files were put back" >&2; exit 4',
        'fi',
        'mv -f "$W/added.next" "$W/added"; mv -f "$W/previous.json.next" "$W/previous.json"; mv -f "$W/applied.json.next" "$W/applied.json"',
        'echo \'{"files":true}\' > "$W/backup.json"',
        'rm -rf "$S"',
        this.stopLines(),
        'exit 0'
    ].join('\n') + '\n';
};

// Puts back the files the last update replaced and removes the ones it added.
AppUpdater.prototype.rollback = function () {
    var self = this;
    if (this.busy) return Promise.reject(fail('An update is already in progress', 'busy'));
    var backup = readJson(this._file('backup.json'));
    if (!backup || !backup.files) return Promise.reject(fail('There is no previous version to go back to', 'no-backup'));
    this.busy = true;
    var W = sq(this.workDir);
    var script = [
        'set -e', 'W=' + W, 'B="$W/backup"',
        this.findLines(),
        '[ -d "$B" ] || { echo "no backup" >&2; exit 3; }',
        'cd "$B"; find . -type f | while IFS= read -r n; do n="${n#./}"; cat "$B/$n" > "$I/$n"; done',
        'if [ -f "$W/added" ]; then while IFS= read -r n; do case "$n" in *..*|/*|"") ;; *) rm -f "$I/$n" ;; esac; done < "$W/added"; fi',
        'if [ -f "$W/previous.json" ] && [ "$(cat "$W/previous.json")" != null ]; then cp "$W/previous.json" "$W/applied.json"; else rm -f "$W/applied.json"; fi',
        'rm -rf "$B" "$W/added" "$W/backup.json" "$W/previous.json"',
        this.stopLines(),
        'exit 0'
    ].join('\n') + '\n';
    return this.status().then(function (st) {
        if (st.installed && !st.canGoBack) throw fail('The app was installed again since the last update: there is nothing to go back to', 'no-backup');
        return self.execute(script, 120000);
    }).then(function (r) {
        if (!r || r.exit_code !== 0 || r.timed_out) throw fail('The previous files could not be put back' + (r && r.stderr ? ': ' + String(r.stderr).trim().slice(0, 200) : ''));
        self.lastCheck = null;
        return {ok: true, note: self.spec.name + ' is back to the files it had before the update'};
    }).then(function (res) { self.busy = false; return res; }, function (e) { self.busy = false; throw e; });
};

// --- All three at once ---
// Checks and updates Vetro, Arn0 and TizenTube in one go for Arn0's own Settings (arn0/src/js/updates.js), with the remote. The dashboard
// does the same from the browser (Update everything); here the service runs it, because Arn0 is closed when its own files are replaced.
// Nothing new is trusted: each part is the updater that already exists, which only takes bundles signed with the update key.
// Nothing is asked of GitHub until someone asks for a check.
var KEEP_MS = 10 * 60000;   // a check this recent is answered again without asking GitHub

// parts, in the order they are updated (Vetro last: it restarts this service):
//   {id, name, check() -> Promise of {state: 'newer'|'same'|'none', version}, apply() -> Promise}
function UpdateAll(options) {
    this.parts = options.parts;
    this.version = options.version || null;   // the Vetro that runs now: after its own update, how Arn0 knows that it stayed
    this.now = options.now || Date.now;
    this.rows = [];
    this.checkedAt = 0;
    this.running = false;
    this.pending = null;
}
UpdateAll.prototype.status = function () {
    return {ok: true, version: this.version, running: this.running, checkedAt: this.checkedAt, parts: this.rows.map(function (r) { return Object.assign({}, r); })};
};
function message(e) { return String(e && e.message || e).slice(0, 200); }
UpdateAll.prototype.check = function (fresh) {
    var self = this;
    if (this.running) return Promise.resolve(this.status());
    if (this.pending) return this.pending;
    var age = this.now() - this.checkedAt;
    if (!fresh && this.checkedAt && age >= 0 && age < KEEP_MS) return Promise.resolve(this.status());
    this.pending = Promise.all(this.parts.map(function (p) {
        return Promise.resolve().then(p.check).then(function (r) { return {id: p.id, name: p.name, state: r.state, version: r.version || null}; },
            function (e) { return {id: p.id, name: p.name, state: 'failed', version: null, error: message(e)}; });
    })).then(function (rows) {
        self.rows = rows; self.pending = null;
        self.checkedAt = rows.some(function (r) { return r.state === 'failed'; }) ? 0 : self.now();
        return self.status();
    });
    return this.pending;
};
// Starts the updates that the last check found and answers at once; status() says how far it is.
UpdateAll.prototype.apply = function () {
    var self = this;
    if (this.running) return Promise.resolve(this.status());
    this.running = true;
    var ready = (this.pending || Promise.resolve()).then(function () {
        if (!self.rows.some(function (r) { return r.state === 'newer'; })) throw new Error('There is no update to install');
    });
    return ready.then(function () {
        self.done = self.parts.reduce(function (before, p) {
            return before.then(function () {
                var row = self.rows.filter(function (r) { return r.id === p.id; })[0];
                if (!row || row.state !== 'newer') return;
                row.state = 'busy';
                return Promise.resolve().then(p.apply).then(function () { row.state = 'updated'; },
                    function (e) { row.state = 'failed'; row.error = message(e); });
            });
        }, Promise.resolve()).then(function () { self.running = false; self.checkedAt = 0; });
        return self.status();
    }, function (e) { self.running = false; throw e; });
};

module.exports = {UpdateAll: UpdateAll, AppUpdater: AppUpdater, verifyBundle: verifyBundle, buildBundle: buildBundle, okPath: okPath, FORMAT: FORMAT, SPECS: SPECS, CONFIG_VERSION_RE: CONFIG_VERSION_RE};
