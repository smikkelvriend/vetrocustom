import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextQueued } from '../utils/queueInsert.js';

const A = { tileRenderer: { contentId: 'a' } };
const B = { lockupViewModel: { contentId: 'b' } };

test('the queue starts after any video, goes on in order and ends', () => {
  assert.equal(nextQueued([A, B], 'other', null), A);
  assert.equal(nextQueued([A, B], 'a', 'a'), B);
  assert.equal(nextQueued([A, B], 'b', 'b'), null);
  assert.equal(nextQueued([A, B], 'other', 'a'), B, 'goes on where it was after something else');
  assert.equal(nextQueued([A, B], 'other', 'b'), null);
});

test('a video left over from an earlier queue does not stop a new one', () => {
  assert.equal(nextQueued([A, B], 'other', 'old'), A);
});

test('previews on the home page do not touch the queue', () => {
  const src = readFileSync(new URL('../features/videoQueuing.js', import.meta.url), 'utf8');
  assert.match(src, /'\/watch'\) === -1 && !window\.isPipPlaying\) return;\s+if \(playerStateObject\.isEnded\)/);
});
