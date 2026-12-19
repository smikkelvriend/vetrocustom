import test from 'node:test';
import assert from 'node:assert/strict';
import { remember, resumePoint } from '../utils/resumeStore.js';
import { nextSpeed } from '../utils/remoteKeys.js';

test('remembers a position in the middle of a video', () => {
    assert.deepEqual(remember({}, 'a', 120.7, 600), { a: 120 });
});
test('forgets finished, very early and unknown-length videos', () => {
    assert.deepEqual(remember({ a: 100 }, 'a', 590, 600), {});
    assert.deepEqual(remember({ a: 100 }, 'a', 10, 600), {});
    assert.deepEqual(remember({ a: 100 }, 'a', 100, NaN), {});
});
test('keeps only the most recent 100 videos', () => {
    let store = {};
    for (let i = 0; i < 105; i++) store = remember(store, 'v' + i, 100, 1000);
    const keys = Object.keys(store);
    assert.equal(keys.length, 100);
    assert.equal(keys[0], 'v5');
    assert.equal(keys.at(-1), 'v104');
});
test('resumes only when it makes sense', () => {
    assert.equal(resumePoint({ a: 120 }, 'a', 600, 0), 120);
    assert.equal(resumePoint({ a: 120 }, 'a', 600, 60), 0, 'already moved or app resumed');
    assert.equal(resumePoint({ a: 590 }, 'a', 600, 0), 0, 'near the end');
    assert.equal(resumePoint({ a: 120 }, 'b', 600, 0), 0);
    assert.equal(resumePoint({ a: 120 }, 'a', NaN, 0), 0);
    assert.equal(resumePoint(undefined, 'a', 600, 0), 0);
});
test('speed presets cycle and wrap', () => {
    assert.equal(nextSpeed(1), 1.25);
    assert.equal(nextSpeed(1.25), 1.5);
    assert.equal(nextSpeed(2), 1);
    assert.equal(nextSpeed(1.1), 1.25);
    assert.equal(nextSpeed(undefined), 1.25);
});
