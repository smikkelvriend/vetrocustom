// Checks the own names of Home apps (Settings → Apps on Home → Rename) without a TV or a browser:
// loads js/brands.js and js/apps.js as the TV does and looks at the items they make.
// Run: npm test
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const js = resolve(import.meta.dirname, '..', 'src', 'js');
const window = {};
window.window = window;
const context = vm.createContext(window);
for (const file of ['brands.js', 'apps.js']) vm.runInContext(readFileSync(resolve(js, file), 'utf8'), context, { filename: file });
const { Apps } = window;

const TUBE = { id: 'xvvl3S1TT1.TizenTubeStandalone', name: 'TizenTube', show: true };
const TUBE2 = { id: 'tUb3Xq7Lm9.Tube', name: 'Tube - Video Player', show: true };
const NOTES = { id: 'AbCdEfGhIj.Notes', name: 'Notes : write things down', show: true };
const one = (app, entry) => Apps.curated([app], { apps: [Object.assign({ id: app.id }, entry)] })[0];

// Saved before this change ({ id, label, brand }): read as before, no own name.
let item = one(TUBE, { label: 'YouTube', brand: 'youtube' });
assert.equal(item.label, 'YouTube');
assert.equal(item.originalLabel, 'YouTube');
assert.equal(item.customName, null);

// An own name: shown, the original kept beside it, the brand still the app's.
item = one(TUBE2, { label: 'Tube', name: 'YouTube' });
assert.equal(item.label, 'YouTube', 'the own name is shown');
assert.equal(item.originalLabel, 'Tube', 'the original name stays');
assert.equal(item.customName, 'YouTube');
// Brands match the app's id and store name (brands.js), so a variant whose id and name do not say youtube/tizentube gets no
// YouTube mark, before or after a rename: the new name never decides the logo.
assert.equal(item.brand, null, 'no YouTube mark from the name alone');
assert.equal(one({ id: 'AbCdEfGhIj.TizenTube', name: 'TizenTube', show: true }, { name: 'YT' }).brand.key, 'youtube', 'another TizenTube id still gets the mark');

// The brand never follows the name: a plain app renamed "Netflix" gets no Netflix logo.
item = one(NOTES, { name: 'Netflix' });
assert.equal(item.brand, null, 'brand matching is on the app, not on the new name');
assert.equal(item.originalLabel, 'Notes', 'no label saved: the store name, shortened');

// TizenTube renamed to something unrelated keeps its YouTube mark.
item = one(TUBE, { label: 'YouTube', brand: 'youtube', name: 'Kids' });
assert.equal(item.brand.key, 'youtube');
assert.equal(item.label, 'Kids');

// Empty, spaces, non-strings and junk read as no name; control characters go; 18 characters at most.
for (const bad of ['', '   ', null, 42, {}, ['x'], undefined]) assert.equal(one(NOTES, { name: bad }).customName, null, JSON.stringify(bad));
assert.equal(Apps.cleanName('  You\u0000Tube\n '), 'YouTube');
assert.equal(Apps.cleanName('A very long name for a tile'), 'A very long name f');
assert.equal(Array.from(Apps.cleanName('😀'.repeat(30))).length, Apps.MAX_NAME, 'counts characters, never cuts an emoji in half');
assert.equal(Apps.MAX_NAME, 18);

// Markup in a name stays text: the item carries it as a plain string (the DOM gets it through textContent).
item = one(NOTES, { name: '<img src=x onerror=1>' });
assert.equal(item.label, '<img src=x onerror', 'kept as text, cut at 18');
assert.equal(typeof item.label, 'string');

// All apps keeps the original names.
assert.deepEqual(Apps.allSorted([TUBE2, NOTES], true).map(i => i.label), ['Notes', 'Tube']);

console.log('PASS own names for Home apps: tolerant read, original kept, brand from the app, bounded, plain text');
