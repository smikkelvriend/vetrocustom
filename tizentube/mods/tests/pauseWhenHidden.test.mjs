import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = {};
let hiddenHandler;
const video = { paused: false, pause() { this.paused = true; } };
globalThis.window = { location: { hash: '' }, localStorage: store, dispatchEvent() {} };
globalThis.CustomEvent = class {};
globalThis.document = {
  hidden: false,
  addEventListener: (type, fn) => { if (type === 'visibilitychange') hiddenHandler = fn; },
  querySelector: (sel) => (sel === 'video' ? video : null),
};
const { configWrite } = await import('../config.js');
await import('../features/pauseWhenHidden.js');

test('does nothing unless enabled', () => {
  document.hidden = true; video.paused = false;
  hiddenHandler();
  assert.equal(video.paused, false);
});

test('pauses when the app goes to the background, and only then', () => {
  configWrite('pauseWhenHidden', true);
  document.hidden = false; hiddenHandler();
  assert.equal(video.paused, false, 'visible again: untouched');
  document.hidden = true; hiddenHandler();
  assert.equal(video.paused, true);
});
