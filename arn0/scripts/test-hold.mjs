// Checks OK held down (js/ui.js) without a TV or a browser: a short press opens, a long one gives the menu, never both.
// Run: npm test
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const on = {};
let now = 0, timers = [];
const node = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, appendChild() {}, parentNode: { classList: { contains: () => false } } });
const window = {
    document: { hidden: false, getElementById: (id) => id === 'hints' ? null : node(), querySelectorAll: () => [], createElement: node,
        addEventListener: (name, fn) => (on[name] = on[name] || []).push(fn) },
    T: (text) => text, Date: { now: () => now },
    setTimeout: (fn, ms) => { const timer = { fn, at: now + ms }; timers.push(timer); return timer; },
    clearTimeout: (timer) => { timers = timers.filter((t) => t !== timer); }
};
window.window = window;
vm.runInContext(readFileSync(resolve(import.meta.dirname, '..', 'src', 'js', 'ui.js'), 'utf8'), vm.createContext(window), { filename: 'ui.js' });
const { UI } = window;
const pass = (ms) => { now += ms; const due = timers.filter((t) => t.at <= now); timers = timers.filter((t) => t.at > now); due.forEach((t) => t.fn()); };
const fire = (name, keyCode) => on[name].forEach((fn) => fn({ keyCode, preventDefault() {} }));
const down = (k = 13) => fire('keydown', k), up = (k = 13) => fire('keyup', k);

let log = [];
const tile = Object.assign(node(), { _item: { id: 'app' } });
UI.init();
UI.register('home', { el: node(), rows: () => [[tile]], activate: (i) => log.push('open ' + i.id), hold: (i) => { log.push('hold ' + i.id); UI.show('list'); } });
UI.register('list', { el: node(), rows: () => [[tile]], activate: () => log.push('chosen') });
UI.show('home');
const said = () => { const l = log; log = []; return l; };

down(); assert.deepEqual(said(), ['open app'], 'until a release was seen, a press opens');
pass(2000); assert.deepEqual(said(), []);
up();
down(); assert.deepEqual(said(), []); pass(200); down(); up(); assert.deepEqual(said(), ['open app'], 'a short press opens once');
pass(2000); assert.deepEqual(said(), []);
down(); for (let i = 0; i < 30; i++) { pass(100); down(); }
assert.deepEqual(said(), ['hold app'], 'the repeats of a held key choose nothing in the menu');
up(); assert.deepEqual(said(), []);
down(); assert.deepEqual(said(), ['chosen'], 'a new press does'); up();
UI.show('home'); down(); pass(200); down(38); pass(1000); up(); assert.deepEqual(said(), [], 'another key in between calls it off');
down(); pass(200); on.visibilitychange.forEach((fn) => fn()); pass(1000); assert.deepEqual(said(), []); up(); assert.deepEqual(said(), []);
console.log('PASS holding OK: short opens, long gives the menu, repeats and other keys do nothing');
