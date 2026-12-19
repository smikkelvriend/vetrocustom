import test from 'node:test';
import assert from 'node:assert/strict';
import { insertAfterCurrent } from '../utils/queueInsert.js';

const v = (id) => ({ tileRenderer: { contentId: id } });
const ids = (list) => list.map((x) => x.tileRenderer.contentId);

test('goes right after the playing video', () => {
    assert.deepEqual(ids(insertAfterCurrent([v('a'), v('b'), v('c')], 'b', v('n'))), ['a', 'b', 'n', 'c']);
});
test('goes last when the playing video is not queued, and works on an empty queue', () => {
    assert.deepEqual(ids(insertAfterCurrent([v('a')], 'zzz', v('n'))), ['a', 'n']);
    assert.deepEqual(ids(insertAfterCurrent([], undefined, v('n'))), ['n']);
});
test('does not change the original list', () => {
    const q = [v('a')];
    insertAfterCurrent(q, 'a', v('n'));
    assert.equal(q.length, 1);
});
