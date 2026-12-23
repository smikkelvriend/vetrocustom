import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { screenOff, screenOnKey } from '../features/screenOff.js';

const src = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('screen off is one sheet; the first key after it only brings the picture back', () => {
  const body = [];
  const realNow = Date.now;
  let now = 10000;
  Date.now = () => now;
  globalThis.document = {
    createElement: () => { const node = { style: {}, remove: () => body.splice(body.indexOf(node), 1) }; return node; },
    body: { appendChild: (node) => body.push(node) },
  };
  try {
    assert.equal(screenOnKey('keydown'), false, 'nothing to do while the screen is on');
    screenOff();
    screenOff();
    assert.equal(body.length, 1);
    now += 200;
    assert.equal(screenOnKey('keyup'), true);
    assert.equal(screenOnKey('keydown'), true);
    assert.equal(body.length, 1, 'the OK that turned it off does not turn it on again');
    now += 5000;
    assert.equal(screenOnKey('keydown'), true);
    assert.equal(body.length, 0);
    assert.equal(screenOnKey('keyup'), true, 'the release is swallowed too');
  } finally {
    Date.now = realNow;
    delete globalThis.document;
  }
});

test('no code shows or hides every element of the page any more, and the red key opens the designs', () => {
  assert.doesNotMatch(src('resolveCommand.js') + src('ui/ui.js'), /of document\.body\.children/);
  assert.match(src('ui/ui.js'), /keyCode === 403 && configRead\('newDesign'\) !== false[\s\S]{0,400}showDesigns\(\)/);
});

test('the new design leaves the mini player visible', () => {
  assert.match(src('features/newDesign.js'), /hasClass\(WATCH\) \|\| window\.isPipPlaying\) leftover = false/);
});
