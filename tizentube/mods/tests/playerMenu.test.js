import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clockOf } from '../utils/chapters.js';

const src = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('chapter times read like the player clock', () => {
  assert.deepEqual([0, 65, 3725, 36000.9].map(clockOf), ['0:00', '1:05', '1:02:05', '10:00:00']);
});

test('the gear menu gets chapters and the sleep timer, and every action it uses exists', () => {
  const menu = src('ui/playerMenu.js');
  const resolve = src('resolveCommand.js');
  assert.match(resolve, /items\.splice\(2, 0, \.\.\.playerMenuRows\(\)\)/);
  for (const [, action] of menu.matchAll(/run\('(\w+)'/g)) assert.ok(resolve.includes(`case '${action}':`), action);
  // The same choices as in the settings.
  assert.ok(src('ui/settings.js').includes('options: [0, 15, 30, 45, 60, 90, 120].map'));
  assert.match(menu, /SLEEP_MINUTES = \[0, 15, 30, 45, 60, 90, 120\]/);
});
