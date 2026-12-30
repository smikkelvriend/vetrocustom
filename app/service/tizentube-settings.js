'use strict';
// TizenTube's settings, kept by Vetro as the backup code TizenTube makes itself ("tt1." and base64url). Its own storage goes when the app
// is removed; after a new installation TizenTube asks for this copy (tizentube/mods/utils/settingsCopy.js) and checks every value in it.
var fs = require('fs');
var atomicFile = require('./atomic-file.js');

var FILE = process.env.VETRO_TIZENTUBE_SETTINGS || '/opt/usr/home/owner/share/vetro-tizentube-settings.json';
var MAX_CODE = 256 * 1024, CODE_RE = /^tt1\.[A-Za-z0-9_-]+$/;

function valid(code) { return typeof code === 'string' && code.length <= MAX_CODE && CODE_RE.test(code); }

function TizenTubeSettings(options) {
    options = options || {};
    this.fs = options.fs || fs;
    this.file = options.file || FILE;
    this.now = options.now || Date.now;
}
TizenTubeSettings.prototype.read = function () {
    var raw;
    try { raw = JSON.parse(this.fs.readFileSync(this.file, 'utf8')); } catch (e) { return {ok: true, saved: false}; }
    if (!raw || !valid(raw.code)) return {ok: true, saved: false};
    return {ok: true, saved: true, at: typeof raw.at === 'number' ? raw.at : 0, by: raw.by === 'dashboard' ? 'dashboard' : 'tizentube', code: raw.code};
};
// by 'dashboard': a settings file was loaded there. TizenTube takes that over at its next start, and knows it by `at`.
TizenTubeSettings.prototype.write = function (code, by) {
    if (!valid(code)) throw Error('No TizenTube settings in the request');
    var at = Math.max(this.now(), (this.read().at || 0) + 1);
    atomicFile.write(this.fs, this.file, JSON.stringify({at: at, by: by, code: code}), {mode: 384});
    return {ok: true, saved: true, at: at};
};

module.exports = {valid: valid, TizenTubeSettings: TizenTubeSettings, MAX_BYTES: MAX_CODE + 1024};
