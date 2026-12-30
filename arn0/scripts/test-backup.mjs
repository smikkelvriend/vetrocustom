// Checks the copy of the settings at Vetro (js/backup.js) without a TV: loads prefs.js and backup.js as the TV does, against a
// made-up Vetro that keeps what it is sent. Run: npm test
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const js = resolve(import.meta.dirname, '..', 'src', 'js');
const read = f => readFileSync(resolve(js, f), 'utf8');
const plain = x => JSON.parse(JSON.stringify(x));

function vetro() {
    const v = { up: true, copy: { ok: true, saved: false }, log: [], at: 100 };
    v.save = (prefs, by) => { v.copy = { ok: true, saved: true, at: ++v.at, by, prefs: plain(prefs) }; return v.copy; };
    return v;
}

// One start of the launcher: `storage` lives on between starts, `run(ms)` lets time pass.
function launcher(v, storage) {
    let now = 0, timers = [], id = 0;
    const listeners = {};
    const w = {
        LAUNCHER_CONFIG: {}, DevLog: { log() {}, errorText: String }, T: s => s, reloads: 0, toasts: [],
        localStorage: { getItem: k => (k in storage ? storage[k] : null), setItem: (k, x) => { storage[k] = String(x); }, removeItem: k => { delete storage[k]; } },
        setTimeout: (fn, ms) => { timers.push({ id: ++id, at: now + (ms || 0), fn }); return id; },
        clearTimeout: x => { timers = timers.filter(t => t.id !== x); },
        document: { hidden: false, addEventListener: (type, fn) => { listeners[type] = fn; } },
        Home: { shown: () => ({ home: [{ id: 'a.A', label: 'A' }], inputs: [] }) },
        XMLHttpRequest: class {
            open(method) { this.method = method; }
            setRequestHeader() {}
            send(body) {
                w.setTimeout(() => {
                    v.log.push(this.method);
                    if (!v.up) return this.onerror();
                    this.status = 200;
                    this.responseText = JSON.stringify(this.method === 'POST' ? v.save(JSON.parse(body).prefs, 'arn0') : v.copy);
                    this.onload();
                }, 5);
            }
        }
    };
    w.window = w;
    w.location = { reload: () => { w.reloads++; } };
    w.UI = { toast: t => w.toasts.push(t), isVisible: name => name === 'home' };
    const context = vm.createContext(w);
    for (const f of ['prefs.js', 'backup.js']) vm.runInContext(read(f), context, { filename: f });
    w.Backup.start();
    w.run = ms => {
        const end = now + ms;
        for (let next; (next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0]);) {
            timers = timers.filter(t => t !== next);
            now = next.at;
            next.fn();
        }
        now = end;
    };
    w.show = () => listeners.visibilitychange();
    return w;
}

const v = vetro();
const tv = {};
let a = launcher(v, tv);
a.run(10000);
assert.deepEqual(v.log, ['GET', 'POST'], 'the first copy');
a.Prefs.get().home = [{ id: 'b.B', label: 'B', name: 'Mine' }];
a.Prefs.save(); a.Prefs.save();
a.run(10000);
assert.equal(v.log.length, 3, 'changes close together are one copy');
v.log.length = 0;
a.Prefs.get().wallpaper.lastChange = 99;
a.Prefs.save();
a.run(10000);
a = launcher(v, tv);
a.run(120000);
assert.deepEqual(v.log, ['GET'], 'nothing changed: nothing is sent');

// Removed and installed again: the copy comes back, once.
const fresh = {};
a = launcher(v, fresh);
a.run(10000);
assert.equal(a.reloads, 1);
a = launcher(v, fresh);
a.run(10000);
assert.equal(a.Prefs.get().home[0].name, 'Mine');
assert.deepEqual([a.reloads, a.toasts.length], [0, 1]);

// Vetro comes up later than the launcher.
v.up = false;
a = launcher(v, {});
a.run(3000);
v.up = true;
a.run(10000);
assert.equal(a.reloads, 1);
v.up = false;
a = launcher(v, {});
a.run(600000);
assert.equal(v.log.filter(x => x === 'GET').length > 0 && a.reloads, 0, 'no Vetro: nothing happens');
v.up = true;

// Something set by hand before the copy was read is newer: it is not thrown away.
a = launcher(v, {});
a.Prefs.get().sound.preset = 'warm';
a.Prefs.save();
a.run(10000);
assert.equal(a.reloads, 0);
assert.equal(v.copy.prefs.sound.preset, 'warm');

// Changed in the dashboard: taken over on screen, once, and not while something here waits to be sent.
v.save({ ...v.copy.prefs, home: [{ id: 'c.C', label: 'C' }] }, 'dashboard');
a.document.hidden = true; a.show(); a.run(100);
assert.equal(a.reloads, 0, 'not in the background');
a.document.hidden = false; a.show(); a.run(100);
assert.equal(a.reloads, 1);
assert.equal(a.Prefs.replace(plain(v.copy.prefs)), true);
a.show(); a.run(100);
assert.equal(a.reloads, 1, 'once');

// A reset stays a reset, and the copy stays until something is set again.
const reset = {};
a = launcher(v, reset);
a.run(100);
a = launcher(v, reset);
a.run(10000);
a.Prefs.reset();
v.log.length = 0;
a = launcher(v, reset);
a.run(120000);
assert.deepEqual([a.reloads, a.Prefs.get().home, v.log.length], [0, null, 1]);
assert.equal(v.copy.prefs.home[0].id, 'c.C');
a.Prefs.get().sound.preset = 'bright';
a.Prefs.save();
a.run(10000);
assert.equal(v.copy.prefs.sound.preset, 'bright');
assert.equal('arn0.reset' in reset, false);
console.log('PASS copy at Vetro: sent once per change, back after a new installation, dashboard changes, reset');
