'use strict';
// The settings of Arn0 and TizenTube, kept by Vetro. One file for both: every file more makes the update script longer (update-size.test.cjs).
// Arn0 Launcher's own settings (the apps on its Home row, their names, the consoles, the look), kept by Vetro. Arn0 keeps them in the
// TV's web storage, which is gone when the app is removed or the TV clears it; the copy here brings them back by itself after a
// new installation (arn0/src/js/backup.js). The dashboard can also change the Home row and the consoles here, and Arn0
// takes that over as soon as its Home is on screen.
//
// Only Arn0's own fields are kept, each checked: another app on the TV can call the route too, and Arn0 loads what is in here.
var fs = require('fs');
var atomicFile = require('./atomic-file.js');

var FILE = process.env.VETRO_ARN0_SETTINGS || '/opt/usr/home/owner/share/vetro-arn0-settings.json';
var MAX_BYTES = 64 * 1024, MAX_ROWS = 100;
var ID_RE = /^[\w.-]{1,120}$/, WORD_RE = /^[\w+-]{1,40}$/, CONTROL_RE = /[\u0000-\u001f\u007f]/g;
// The simple settings: which fields each group has and what kind of value.
var GROUPS = {
    sound: {enabled: 'boolean', preset: 'word'},
    wallpaper: {mode: 'word', photo: 'word', source: 'word', interval: 'word', lastChange: 'number'},
    screensaver: {enabled: 'boolean', delay: 'word', photoEvery: 'word', dark: 'word'},
    appearance: {clock: 'word', showDate: 'boolean', language: 'word', locale: 'word', font: 'word', names: 'word'},
    weather: {place: 'name', latitude: 'number', longitude: 'number', unit: 'word', home: 'boolean'},
    updates: {notify: 'boolean'}
};

function isObject(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
function text(v, max) { return typeof v === 'string' ? v.replace(CONTROL_RE, '').trim().slice(0, max) : ''; }
function fits(kind, v) { return kind === 'word' ? typeof v === 'string' && WORD_RE.test(v) : kind === 'name' ? typeof v === 'string' && !!v && text(v, 80) === v : kind === 'number' ? typeof v === 'number' && isFinite(v) : typeof v === kind; }

function homeRow(e) {
    if (!isObject(e) || typeof e.id !== 'string' || !ID_RE.test(e.id)) return null;
    var row = {id: e.id};
    ['label', 'name'].forEach(function (k) { var t = text(e[k], 60); if (t) row[k] = t; });
    if (fits('word', e.brand)) row.brand = e.brand;
    return row;
}
function inputRow(e) {
    if (!isObject(e) || typeof e.hdmi !== 'number' || !(e.hdmi >= 1 && e.hdmi <= 8) || e.hdmi % 1) return null;
    var row = {hdmi: e.hdmi, label: text(e.label, 60) || 'HDMI ' + e.hdmi};
    if (fits('word', e.brand)) row.brand = e.brand;
    if (fits('word', e.method)) row.method = e.method;
    if (typeof e.hidden === 'boolean') row.hidden = e.hidden;
    return row;
}
function rows(list, one) { return list.slice(0, MAX_ROWS).map(one).filter(Boolean); }

// What is left of the settings when everything that is not Arn0's is taken out; null when nothing is.
function clean(prefs) {
    if (!isObject(prefs)) return null;
    var out = {};
    Object.keys(GROUPS).forEach(function (g) {
        if (!isObject(prefs[g])) return;
        Object.keys(GROUPS[g]).forEach(function (k) { if (fits(GROUPS[g][k], prefs[g][k])) (out[g] = out[g] || {})[k] = prefs[g][k]; });
    });
    // An empty Home row is no choice (Arn0 always keeps one app); no consoles is.
    if (Array.isArray(prefs.home)) { var home = rows(prefs.home, homeRow); if (home.length) out.home = home; }
    if (Array.isArray(prefs.inputs)) out.inputs = rows(prefs.inputs, inputRow);
    return Object.keys(out).length ? out : null;
}

function Arn0Settings(options) {
    options = options || {};
    this.fs = options.fs || fs;
    this.file = options.file || FILE;
    this.now = options.now || Date.now;
}
// {saved, at, by, prefs, shown}: `by` is who wrote it last, 'arn0' or 'dashboard'. `shown` is what Arn0 has on Home while the owner
// never changed it (its built-in rows), so the dashboard has something to start from.
Arn0Settings.prototype.read = function () {
    var raw;
    try { raw = JSON.parse(this.fs.readFileSync(this.file, 'utf8')); } catch (e) { return {ok: true, saved: false}; }
    var prefs = isObject(raw) ? clean(raw.prefs) : null;
    if (!prefs) return {ok: true, saved: false};
    return {ok: true, saved: true, at: typeof raw.at === 'number' ? raw.at : 0, by: raw.by === 'dashboard' ? 'dashboard' : 'arn0', prefs: prefs, shown: clean(raw.shown) || {}};
};
Arn0Settings.prototype.write = function (prefs, by, shown) {
    var kept = clean(prefs), before = this.read();
    if (!kept) throw Error('No Arn0 settings in the request');
    // `at` is also how Arn0 tells a change of the dashboard from one it already has: it always moves on, whatever the TV's clock does.
    var at = Math.max(this.now(), (before.at || 0) + 1);
    atomicFile.write(this.fs, this.file, JSON.stringify({at: at, by: by, prefs: kept, shown: clean(shown) || before.shown || {}}), {mode: 384});
    return this.read();
};
// The dashboard changes only the Home row and the consoles; the rest stays as Arn0 last sent it.
Arn0Settings.prototype.edit = function (change) {
    var cur = this.read();
    if (!cur.saved) throw Error('Arn0 has not sent its settings yet. Open Arn0 on the TV once.');
    if (typeof change.at === 'number' && change.at !== cur.at) throw Error('Arn0 changed on the TV in the meantime. Read it again.');
    var next = JSON.parse(JSON.stringify(cur.prefs));
    if (Array.isArray(change.home)) {
        next.home = rows(change.home, homeRow);
        if (!next.home.length) throw Error('Home needs at least one app');
    }
    if (Array.isArray(change.inputs)) next.inputs = rows(change.inputs, inputRow);
    return this.write(next, 'dashboard');
};

// A settings file loaded in the dashboard: all of it, also when Arn0 has not been opened on this TV yet.
Arn0Settings.prototype.load = function (prefs) { return this.write(prefs, 'dashboard'); };

// --- TizenTube ---
// TizenTube's settings, kept by Vetro as the backup code TizenTube makes itself ("tt1." and base64url). Its own storage goes when the app
// is removed; after a new installation TizenTube asks for this copy (tizentube/mods/utils/settingsCopy.js) and checks every value in it.
var TT_FILE = process.env.VETRO_TIZENTUBE_SETTINGS || '/opt/usr/home/owner/share/vetro-tizentube-settings.json';
var MAX_CODE = 256 * 1024, CODE_RE = /^tt1\.[A-Za-z0-9_-]+$/;

function validCode(code) { return typeof code === 'string' && code.length <= MAX_CODE && CODE_RE.test(code); }

function TizenTubeSettings(options) {
    options = options || {};
    this.fs = options.fs || fs;
    this.file = options.file || TT_FILE;
    this.now = options.now || Date.now;
}
TizenTubeSettings.prototype.read = function () {
    var raw;
    try { raw = JSON.parse(this.fs.readFileSync(this.file, 'utf8')); } catch (e) { return {ok: true, saved: false}; }
    if (!raw || !validCode(raw.code)) return {ok: true, saved: false};
    return {ok: true, saved: true, at: typeof raw.at === 'number' ? raw.at : 0, by: raw.by === 'dashboard' ? 'dashboard' : 'tizentube', code: raw.code};
};
// by 'dashboard': a settings file was loaded there. TizenTube takes that over at its next start, and knows it by `at`.
TizenTubeSettings.prototype.write = function (code, by) {
    if (!validCode(code)) throw Error('No TizenTube settings in the request');
    var at = Math.max(this.now(), (this.read().at || 0) + 1);
    atomicFile.write(this.fs, this.file, JSON.stringify({at: at, by: by, code: code}), {mode: 384});
    return {ok: true, saved: true, at: at};
};

// The speed measurement of TizenTube (tizentube/mods/utils/speedStats.js), for the dashboard: times in ms, nothing about what was watched.
var SPEED_FILE = process.env.VETRO_TIZENTUBE_SPEED || '/opt/usr/home/owner/share/vetro-tizentube-speed.json';
function ms(v) { return typeof v === 'number' && v >= 0 && v < 600000 ? Math.round(v) : null; }
function cleanSpeed(raw) {
    if (!raw || typeof raw !== 'object') return null;
    function times(list) { return (Array.isArray(list) ? list : []).slice(-20).map(ms).filter(function (v) { return v !== null; }); }
    var out = {videos: times(raw.videos), pages: times(raw.pages), starts: []};
    (Array.isArray(raw.starts) ? raw.starts : []).slice(-10).forEach(function (s) {
        var row = {};
        ['total', 'service', 'network', 'script', 'home'].forEach(function (k) { var v = s && ms(s[k]); if (typeof v === 'number') row[k] = v; });
        if (row.total !== undefined) out.starts.push(row);
    });
    return out.videos.length || out.pages.length || out.starts.length ? out : null;
}
// The videos TizenTube was not finished with (tizentube/mods/features/recentVideos.js), for "Continue watching" in Arn0. Only Arn0 on this TV
// and a signed-in dashboard can read them, like the rest of the answer of /arn0-settings.
var RECENT_FILE = process.env.VETRO_TIZENTUBE_RECENT || '/opt/usr/home/owner/share/vetro-tizentube-recent.json';
var VIDEO_RE = /^[A-Za-z0-9_-]{11}$/;
function cleanRecent(raw) {
    if (!Array.isArray(raw)) return null;
    return raw.filter(function (v) { return v && VIDEO_RE.test(v.id) && text(v.title, 100); }).slice(0, 5).map(function (v) {
        var number = function (n) { return typeof n === 'number' && n >= 0 && n < 1e6 ? Math.round(n) : 0; };
        return {id: v.id, title: text(v.title, 100), author: text(v.author, 60) || '', seconds: number(v.seconds), duration: number(v.duration)};
    });
}
// What TizenTube reports and Vetro only passes on: {at, value} in a file.
function Report(file, clean) { this.file = file; this.clean = clean; }
Report.prototype.read = function (file) {
    try { var raw = JSON.parse(fs.readFileSync(file || this.file, 'utf8')); return {at: typeof raw.at === 'number' ? raw.at : 0, value: this.clean(raw.value)}; } catch (e) { return {at: 0, value: null}; }
};
Report.prototype.write = function (json, file) {
    var value = null;
    try { value = this.clean(JSON.parse(json)); } catch (e) { value = null; }
    if (!value) throw Error('Nothing usable in the request');
    atomicFile.write(fs, file || this.file, JSON.stringify({at: Date.now(), value: value}), {mode: 384});
    return {ok: true};
};
var speed = new Report(SPEED_FILE, cleanSpeed), recent = new Report(RECENT_FILE, cleanRecent);

// --- The owner's own photos for Arn0's wallpaper and screen saver ---
// The dashboard makes them the size of the screen before sending (dashboard.js), each with a small one for Arn0's Settings. The folder's
// name starts with vetro-, so "Remove saved data" (restore.js) takes it along.
var PHOTO_DIR = process.env.VETRO_ARN0_PHOTOS || '/opt/usr/home/owner/share/vetro-arn0-photos';
var PHOTO_MAX = 24, PHOTO_BYTES = 1536 * 1024, THUMB_BYTES = 128 * 1024;
var PHOTO_FILE_RE = /^([a-z0-9]{8,24})(-s)?\.jpg$/, PHOTO_ID_RE = /^[a-z0-9]{8,24}$/, BASE64_RE = /^[A-Za-z0-9+\/]+={0,2}$/;

function jpeg(text, max) {
    if (typeof text !== 'string' || text.length > max * 4 / 3 + 4 || !BASE64_RE.test(text)) throw Error('This photo is too large or not readable');
    var b = Buffer.from(text, 'base64');
    if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw Error('This is not a JPEG photo');
    return b;
}
function Arn0Photos(options) {
    options = options || {};
    this.fs = options.fs || fs;
    this.dir = options.dir || PHOTO_DIR;
    this.now = options.now || Date.now;
}
// The ids, oldest first: an id starts with the time it was added.
Arn0Photos.prototype.list = function () {
    var names;
    try { names = this.fs.readdirSync(this.dir); } catch (e) { return []; }
    return names.filter(function (n) { var m = PHOTO_FILE_RE.exec(n); return m && !m[2] && names.indexOf(m[1] + '-s.jpg') >= 0; }).map(function (n) { return n.slice(0, -4); }).sort();
};
Arn0Photos.prototype.add = function (photo, thumb) {
    var big = jpeg(photo, PHOTO_BYTES), small = jpeg(thumb, THUMB_BYTES);
    if (this.list().length >= PHOTO_MAX) throw Error('There is room for ' + PHOTO_MAX + ' photos. Remove one first.');
    try { this.fs.mkdirSync(this.dir, 448); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    var id = ('000000000' + this.now().toString(36)).slice(-9) + require('crypto').randomBytes(4).toString('hex');
    var base = this.dir + '/' + id;
    try {
        this.fs.writeFileSync(base + '-s.jpg', small, {mode: 384});
        this.fs.writeFileSync(base + '.jpg.tmp', big, {mode: 384});
        this.fs.renameSync(base + '.jpg.tmp', base + '.jpg');   // listed only when it is whole
    } catch (e) { this.remove(id); throw e; }
    return id;
};
Arn0Photos.prototype.remove = function (id) {
    if (typeof id !== 'string' || !PHOTO_ID_RE.test(id)) throw Error('Unknown photo');
    var self = this;
    ['.jpg', '-s.jpg', '.jpg.tmp'].forEach(function (end) { try { self.fs.unlinkSync(self.dir + '/' + id + end); } catch (e) { if (e.code !== 'ENOENT') throw e; } });
};
// The file of /arn0-photos/<name>, or null.
Arn0Photos.prototype.file = function (name) {
    if (!PHOTO_FILE_RE.test(name)) return null;
    try { return this.fs.readFileSync(this.dir + '/' + name); } catch (e) { return null; }
};

// --- The TV's own sleep timer and picture mode, for Arn0 ---
// The same reads and writes as the cards of Vetro's launcher, which Arn0 replaces (dock/src/Core/TvSettingsCards.cs says where they come from).
var SLEEP_INDEX = 'memory/menu/system/time/sleeptimer/savetime', SLEEP_LEFT = 'db/menu/system/time/sleeptimer/time_t', SLEEP_MINUTES = [0, 30, 60, 120, 180];
var PICTURE_MODES = [[65536, 'Dynamic'], [393224, 'Dynamic'], [65541, 'Entertain'], [65537, 'Standard'], [393216, 'Standard'], [458753, 'Standard'], [458756, 'Standard'],
    [65552, 'Eco'], [393227, 'Eco'], [458775, 'Eco'], [458776, 'Eco'], [65542, 'Natural'], [65538, 'Movie'], [393217, 'Movie'], [65539, 'Calibrated Night'],
    [65540, 'Calibrated Day'], [393218, 'Calibrated Night'], [393219, 'Calibrated Day'], [589824, 'Adaptive Picture'], [589825, 'Adaptive Picture'],
    [655360, 'Filmmaker Mode'], [655361, 'Filmmaker Mode']];
var SAMSUNG_HOME_PICTURE = 327705;      // set by Samsung's Home while it is on screen; any other mode may be chosen then
var AVOC = 'org.tizen.tv.avoc /org/tizen/tv/avoc org.tizen.tv.avoc.AvOutputControl ', AVOC_READ = 'busctl --timeout=3 call ' + AVOC;
var TV_READ = 'vconftool get ' + SLEEP_INDEX + '; vconftool get ' + SLEEP_LEFT + '; echo __PICTURE__; ' + AVOC_READ + 'GetPictureMode i 1 || echo x; echo __MODES__; ' +
    'dbus-send --system --reply-timeout=3000 --print-reply=literal --dest=org.tizen.tv.avoc /org/tizen/tv/avoc org.tizen.tv.avoc.AvOutputControl.CheckPictureModeByGroup array:int32:' +
    PICTURE_MODES.map(function (m) { return m[0]; }).join(',') + ' int32:' + PICTURE_MODES.length + ' 2>/dev/null; echo __APPS__; /usr/bin/app_launcher -S; true';
// Apps from the store and the few that come with the TV: what may be closed. Nothing of the TV itself, Vetro (this service) or Arn0.
var CLOSABLE_RE = /^(?:(?!vetrotvapp\.|Arn0Lnchr0\.)[A-Za-z0-9]{10}\.[A-Za-z0-9_-]{1,60}|\d{9,13}|org\.tizen\.(?:netflix-app|primevideo|browser|apple\.apple-music)|com\.samsung\.tv\.(?:aria-video|cobalt-yt))$/;

// Asked one by one (a second or more) on a TV that does not take the list above: older ones answer -1 when they do not know a mode in it.
var MODES_READ = PICTURE_MODES.map(function (m) { return AVOC_READ + 'CheckPictureModeByMode i ' + m[0] + ' || echo x'; }).join('; ') + '; true';
// What dbus-send printed as the lines busctl gives, or null: "array [", an "int32 n" per mode, "]", then "int32 0" for all well.
function groupLines(text) {
    var m = /array \[([^\]]*)\]\s*int32 0\s*$/.exec(text || ''), n = m ? m[1].match(/int32 -?\d+/g) || [] : [];
    return n.length === PICTURE_MODES.length ? n.map(function (l) { return 'i ' + l.slice(6); }) : null;
}

function parseTv(out, checked) {
    var parts = String(out || '').replace(/\r/g, '').split(/__(?:PICTURE|MODES|APPS)__\n/);
    var number = function (key) { var m = new RegExp('^' + key + ', value = (-?\\d+) \\(', 'm').exec(parts[0]); return m ? +m[1] : null; };
    var minutes = SLEEP_MINUTES[number(SLEEP_INDEX)], left = number(SLEEP_LEFT);
    var now = /^ii (\d+) 0\s*$/.exec(parts[1] || ''), current = now ? +now[1] : null, seen = {}, modes = [];
    var lines = groupLines(parts[2]) || String(checked || '').split('\n').filter(function (l) { return l.trim(); });
    if (current !== null) PICTURE_MODES.forEach(function (m, i) {
        if (!/^i 1\s*$/.test(lines[i] || '')) return;
        if (!seen[m[1]]) modes.push(seen[m[1]] = {id: m[0], name: m[1], on: false});
        if (m[0] === current) seen[m[1]].on = true;
    });
    // Game mode and the like: the TV's own menu wants that turned off first.
    var free = current === SAMSUNG_HOME_PICTURE || modes.some(function (m) { return m.on; });
    return {ok: true, sleep: minutes === undefined ? null : {minutes: minutes, left: minutes && left > 0 ? left : 0}, sleepChoices: SLEEP_MINUTES, picture: free ? modes : [],
        running: (parts[3] || '').split('\n').map(function (l) { var m = /^\s*(\S+) \(\d+\)\s*$/.exec(l); return m ? m[1] : ''; }).filter(function (id, i, all) { return CLOSABLE_RE.test(id) && all.indexOf(id) === i; })};
}
function TvChoices(execute) { this.execute = execute; }
TvChoices.prototype.read = function () {
    var self = this;
    return this.execute(TV_READ, 60000).then(function (r) {
        var out = String(r && r.stdout || '').replace(/\r/g, '');
        if (groupLines(out.split(/__(?:MODES|APPS)__\n/)[1]) || !/__PICTURE__\nii \d+ 0\s/.test(out)) return parseTv(out);
        return self.execute(MODES_READ, 60000).then(function (c) { return parseTv(out, String(c && c.stdout || '').replace(/\r/g, '')); });
    });
};
// {sleep: minutes}, {picture: id} or {close: app id}: one of what read() offers. Answers with what the TV says afterwards.
TvChoices.prototype.set = function (p) {
    var self = this, index = SLEEP_MINUTES.indexOf(p && p.sleep);
    return this.read().then(function (tv) {
        if (index >= 0 && tv.sleep) return 'vconftool set -f -t int ' + SLEEP_INDEX + ' ' + index + ' && vconftool set -f -t string ' + SLEEP_LEFT + ' ' + SLEEP_MINUTES[index];
        if (p && tv.picture.some(function (m) { return m.id === p.picture; })) return 'busctl call ' + AVOC + 'SetPictureMode ii ' + p.picture + ' 1';
        // Asked to close first, as the launcher's Task manager does; stopped when it is still there after two seconds.
        if (p && tv.running.indexOf(p.close) >= 0) return 'A=' + p.close + '; L=/usr/bin/app_launcher; $L -t $A; sleep 2; $L -r $A | grep -q "result: running" && $L -k $A; sleep 1; true';
        throw Error('The TV does not offer this now');
    }).then(function (command) { return self.execute(command, 30000); }).then(function () { return self.read(); }).then(function (tv) {
        var done = p.close ? tv.running.indexOf(p.close) < 0 : index >= 0 ? tv.sleep && tv.sleep.minutes === p.sleep : tv.picture.some(function (m) { return m.on && m.id === p.picture; });
        if (!done) throw Error('The TV did not keep the change');
        return tv;
    });
};

// --- Check this TV: tries the parts of this fork that only a TV can show to work, and says what came back ---
// tests: [{name, run() -> text, or a Promise of it; throws when the part does not work}]. Each has its own time limit; one that fails or
// hangs does not stop the others. Reads only.
function selfCheck(tests, ms) {
    ms = ms || 30000;
    return Promise.all(tests.map(function (t) {
        var started = Date.now(), timer;
        var limit = new Promise(function (resolve, reject) { timer = setTimeout(function () { reject(Error('No answer after ' + Math.round(ms / 1000) + ' s')); }, ms); });
        var row = function (ok) { return function (r) {
            clearTimeout(timer);
            return {name: t.name, ok: ok, text: text(String(ok ? r : r && r.message || r).replace(/\s+/g, ' '), 300) || '', ms: Date.now() - started};
        }; };
        return Promise.race([Promise.resolve().then(t.run), limit]).then(row(true), row(false));
    }));
}
function ago(at) {
    var min = Math.max(0, Math.round((Date.now() - at) / 60000));
    return min < 120 ? min + ' min ago' : min < 2880 ? Math.round(min / 60) + ' h ago' : Math.round(min / 1440) + ' days ago';
}
function describeTv(tv) {
    if (!tv.sleep) throw Error('The sleep timer could not be read');
    var on = tv.picture.filter(function (m) { return m.on; })[0];
    return 'sleep timer ' + (tv.sleep.minutes || 'off') + ', ' + tv.picture.length + ' picture modes' + (on ? ' (now ' + on.name + ')' : '') + ', ' + tv.running.length + ' apps open';
}
function describeSpeed(r) {
    var s = r.value, mean = function (l) { return (l.reduce(function (a, b) { return a + b; }, 0) / l.length / 1000).toFixed(1) + ' s'; };
    if (!s) throw Error('Nothing measured yet: start TizenTube 2.9.6 or newer once');
    return ago(r.at) + (s.starts.length ? ', start ' + mean(s.starts.map(function (x) { return x.total; })) + ' (' + s.starts.length + ')' : '') +
        (s.videos.length ? ', video ' + mean(s.videos) + ' (' + s.videos.length + ')' : '') + (s.pages.length ? ', page ' + mean(s.pages) + ' (' + s.pages.length + ')' : '');
}

// --- A YouTube link opened on the TV, sent from the dashboard ---
var LINK_RE = /^(?:https?:\/\/)?(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i;
// A phone's Share gives the title and the link together: any word of it may be the link. A bare id counts only on its own.
function videoIdOf(link) {
    var words = String(link || '').slice(0, 2000).trim().split(/\s+/), found = null;
    words.forEach(function (w) { var m = LINK_RE.exec(w); if (m && !found) found = m[1]; });
    return found || (words.length === 1 && VIDEO_RE.test(words[0]) ? words[0] : null);
}
// TizenTube gets the video twice: as the argument it is started with, and through its own service for when it is open already
// (it asks there: tizentube/mods/utils/wantedVideo.js). It opens it once. offer() hands it to that service: Promise of 'ok',
// 'away' (not running yet) or 'old' (a version that does not know this).
function playOnTv(id, appId, execute, offer, wait) {
    if (!VIDEO_RE.test(id)) return Promise.reject(Error('This is not a link to a YouTube video'));
    var hand = function (left) {
        return offer(id).then(function (r) { return r === 'away' && left ? wait(1000).then(function () { return hand(left - 1); }) : r; });
    };
    return execute('/usr/bin/app_launcher -s ' + appId + ' module \'{"args":"v=' + id + '"}\'', 15000).then(function (r) {
        if (!r || r.timed_out || r.exit_code) throw Error('TizenTube could not be opened');
        hand(25);
        return {ok: true, id: id};
    });
}

module.exports = {videoIdOf: videoIdOf, playOnTv: playOnTv, selfCheck: selfCheck, ago: ago, describeTv: describeTv, describeSpeed: describeSpeed, TvChoices: TvChoices, parseTv: parseTv, speed: speed, recent: recent, Arn0Photos: Arn0Photos, PHOTO_MAX: PHOTO_MAX, PHOTO_BODY_BYTES: Math.ceil((PHOTO_BYTES + THUMB_BYTES) * 4 / 3) + 1024, Arn0Settings: Arn0Settings, clean: clean, MAX_BYTES: MAX_BYTES,
    TizenTubeSettings: TizenTubeSettings, validCode: validCode, MAX_CODE_BYTES: MAX_CODE + 1024};
