// Checks that the click of js/sound.js does not keep the TV's sound output open. Run: npm test
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = readFileSync(resolve(import.meta.dirname, '..', 'src', 'js', 'sound.js'), 'utf8');
let now = 1000, timers = [], id = 0, onShow = null;
const calls = [];
const part = () => ({ frequency: {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() { calls.push('click'); }, stop() {} });
const w = {
    LAUNCHER_CONFIG: {}, T: s => s, DevLog: { log() {}, errorText: String }, Date: { now: () => now },
    setTimeout: (fn, ms) => { timers.push({ id: ++id, at: now + ms, fn }); return id; },
    clearTimeout: x => { timers = timers.filter(t => t.id !== x); },
    document: { hidden: false, addEventListener: (type, fn) => { onShow = fn; } },
    // Like the real one, `state` only follows later: here it never does, so sound.js has to remember what it asked for.
    AudioContext: class {
        constructor() { this.state = 'running'; this.currentTime = 0; calls.push('open'); }
        createOscillator() { return part(); }
        createGain() { return part(); }
        suspend() { calls.push('rest'); return Promise.resolve(); }
        resume() { calls.push('wake'); return Promise.resolve(); }
    }
};
w.window = w;
vm.runInNewContext(source, w);
const run = ms => {
    const end = now + ms;
    for (;;) {
        const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        now = next.at;
        timers = timers.filter(t => t !== next);
        next.fn();
    }
    now = end;
};
const took = () => calls.splice(0).join(' ');

w.Sound.play('move');
run(5000);
w.Sound.play('move');
run(9000);
assert.equal(took(), 'open click click', 'stays open while keys are pressed');
run(2000);
assert.equal(took(), 'rest', 'rests ten seconds after the last click');
run(60000);
assert.equal(took(), '', 'and asks nothing more');
w.Sound.play('move');
assert.equal(took(), 'wake click', 'the next key wakes it');
w.document.hidden = true;
onShow();
assert.equal(took(), 'rest', 'rests at once when another app opens');
run(60000);
assert.equal(took(), '');
w.document.hidden = false;
onShow();
assert.equal(took(), '', 'coming back does not open the sound output');
w.Sound.play('move');
assert.equal(took(), 'wake click');
console.log('Sound: all checks passed');
