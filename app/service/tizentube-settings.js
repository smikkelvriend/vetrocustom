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
    return {ok: true, saved: true, at: typeof raw.at === 'number' ? raw.at : 0, code: raw.code};
};
TizenTubeSettings.prototype.write = function (code) {
    if (!valid(code)) throw Error('No TizenTube settings in the request');
    var at = this.now();
    atomicFile.write(this.fs, this.file, JSON.stringify({at: at, code: code}), {mode: 384});
    return {ok: true, saved: true, at: at};
};

module.exports = {TizenTubeSettings: TizenTubeSettings, MAX_BYTES: MAX_CODE + 1024};
