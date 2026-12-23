import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { orderSettings, SETTINGS_ORDER } from '../ui/settingsOrder.js';
import en from '../translations/en.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(root, p), 'utf8');

test('the top-level menu runs from playing, to blocking, to the app, to the project; unknown entries go last and gaps are skipped', () => {
    const ids = [
        'support',
        'about',
        'updates',
        'device',
        'appearance',
        'dearrow',
        'unknown',
        null,
        'quality',
        'links',
        'language',
        'recache',
        'sponsorblock',
        'captions',
        'adblock',
        'playback',
        'feed',
        'security',
        'designs',
        'night',
        'accent',
        'design',
    ];
    const ordered = orderSettings(ids.map((id) => (id ? { id } : null))).map((s) => s.id);
    assert.deepEqual(ordered, [...SETTINGS_ORDER, 'unknown']);
    assert.equal(new Set(SETTINGS_ORDER).size, SETTINGS_ORDER.length);
});

test('every top-level settings entry built in settings.js has an id the order knows', () => {
    const src = read('mods/ui/settings.js');
    const own = src.slice(src.indexOf('const settings = ['), src.indexOf("id: 'misc'"));
    const ids = [...own.matchAll(/^ {12}id: '([a-z]+)',/gm)].map((m) => m[1]);
    assert.ok(ids.length >= 7, 'found the entries');
    assert.equal(new Set(ids).size, ids.length, 'ids are unique');
    for (const id of ids) assert.ok(SETTINGS_ORDER.includes(id), `${id} is in SETTINGS_ORDER`);
});

test('support goes to the maintainer, the original author stays credited, and no old sponsor or chat links remain in the UI', () => {
    const ui = read('mods/ui/settings.js') + JSON.stringify(en);
    assert.match(ui, /github\.com\/sponsors\/whoisjayd/);
    assert.doesNotMatch(ui, /sponsors\/reisxd|buymeacoffee|discord\.gg|t\.me\/|tizentube\.6513006/i);
    assert.match(en.settings.options.about.fork, /Reis Can/);
    assert.match(en.settings.options.about.fork, /github\.com\/reisxd\/TizenTube/);
    assert.match(en.settings.options.about.license, /GPL|General Public License/);
});

test('the license, notice, gratitude and funding files are present and keep the original credit', () => {
    assert.match(read('LICENSE'), /GNU GENERAL PUBLIC LICENSE/);
    assert.match(read('NOTICE'), /Reis Can/);
    assert.match(read('NOTICE'), /GNU General Public License/);
    assert.match(read('GRATITUDE.md'), /reisxd/);
    assert.match(read('.github/FUNDING.yml'), /^github: whoisjayd$/m);
    assert.match(read('README.md'), /maintained fork of \[TizenTube\]/);
    assert.match(read('package.json'), /Reis Can/);
});
