// Every text the launcher shows has a Dutch translation with the same {0} places, and the language choice behaves.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = resolve(import.meta.dirname, '..', 'src');
const read = (f) => readFileSync(resolve(src, f), 'utf8');

function start(tv, saved) {
    const store = saved ? { 'arn0.prefs.v1': JSON.stringify(saved) } : {};
    const window = {
        navigator: { language: tv }, document: { documentElement: {}, querySelectorAll: () => [] },
        localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    };
    window.window = window;
    const context = vm.createContext(window);
    for (const f of ['js/config.js', 'js/wallpapers.js', 'js/prefs.js', 'js/i18n.js']) vm.runInContext(read(f), context, { filename: f });
    window.saved = () => JSON.parse(store['arn0.prefs.v1'] || 'null');
    return window;
}

let w = start('nl-NL');
const places = (s) => (s.match(/\{\d\}/g) || []).sort().join();
const needed = new Set();
for (const f of readdirSync(resolve(src, 'js')).filter((n) => n !== 'i18n.js')) {
    for (const m of read('js/' + f).matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)) needed.add(m[1].replace(/\\'/g, "'"));
}
for (const m of read('index.html').matchAll(/<(?:h1|h2)[^>]*>([^<]+)<|class="dialog-title">([^<]+)</g)) needed.add(m[1] || m[2]);
for (const p of w.WALLPAPERS) needed.add(p.title);
for (const p of Object.values(w.LAUNCHER_CONFIG.sound.presets)) needed.add(p.label);
assert.ok(needed.size > 100, 'found the texts');
for (const text of needed) {
    assert.ok(Object.hasOwn(w.I18n.NL, text), 'no Dutch text for: ' + text);
    assert.equal(places(w.I18n.NL[text]), places(text), text);
}

// A Dutch TV starts in Dutch, date included, also with settings saved by an earlier version.
assert.equal(w.T('Settings'), 'Instellingen');
assert.equal(w.saved().appearance.locale, 'nl-NL');
w = start('nl-NL', { appearance: { clock: '12h', locale: 'en-GB' } });
assert.equal(w.I18n.language(), 'nl');
assert.deepEqual([w.saved().appearance.locale, w.saved().appearance.clock], ['nl-NL', '12h']);
// A date language chosen on purpose stays; a chosen launcher language is not overruled by the TV's.
assert.equal(start('nl-NL', { appearance: { locale: 'fr-FR' } }).saved().appearance.locale, 'fr-FR');
assert.equal(start('nl-NL', { appearance: { language: 'en', locale: 'en-GB' } }).T('Settings'), 'Settings');
assert.equal(start('en-GB', { appearance: { language: 'nl' } }).T('Settings'), 'Instellingen');
// Any other TV stays as it was.
w = start('fr-FR');
assert.equal(w.T('Settings'), 'Settings');
assert.equal(w.saved(), null);
// Names are put in as they are, and unknown texts stay.
w.I18n.choose('nl');
w = start('en-GB', { appearance: { language: 'nl' } });
assert.equal(w.T('Added {0} to Home', '$& {1}'), '$& {1} staat nu op Home');
assert.equal(w.T('toString'), 'toString');

console.log('PASS launcher texts: ' + needed.size + ' in Dutch, TV language at first start, the choice kept');
