import test from 'node:test';
import assert from 'node:assert/strict';
import { addLast, insertAfterCurrent, nextQueued, queuedId, removeQueued } from '../utils/queueInsert.js';
import { loadQueue, saveQueue } from '../utils/queueStore.js';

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

test('a video is queued once, so the end of the queue never leads back to its start', () => {
    const q = addLast([v('a'), v('b')], v('a'), null);
    assert.deepEqual(ids(q), ['a', 'b'], 'still to come: stays where it is');
    assert.deepEqual(ids(addLast(q, v('a'), 'a')), ['a', 'b'], 'playing now');
    assert.deepEqual(ids(addLast(q, v('a'), 'b')), ['b', 'a'], 'already watched: once more, at the end');
    assert.deepEqual(ids(addLast([v('a')], v('b'), 'a')), ['a', 'b']);
    assert.deepEqual(ids(insertAfterCurrent([v('a'), v('b'), v('c')], 'a', v('c'))), ['a', 'c', 'b']);
    assert.deepEqual(ids(insertAfterCurrent([v('a'), v('b')], 'b', v('a'))), ['b', 'a']);
    assert.deepEqual(ids(insertAfterCurrent([v('a'), v('b')], 'a', v('a'))), ['a', 'b']);
});

test('after a video is taken out the queue goes on where it was', () => {
    const q = [v('a'), v('b'), v('c')];
    for (const [gone, next] of [['a', 'c'], ['b', 'c'], ['c', null]]) {
        const left = removeQueued(q, gone, 'b');
        assert.equal(left.videos.length, 2);
        assert.equal(queuedId(nextQueued(left.videos, 'b', left.lastId)), next, `without ${gone}`);
    }
    assert.deepEqual(removeQueued(q, 'zzz', 'b'), { videos: q, lastId: 'b' });
    assert.equal(queuedId(nextQueued(removeQueued(q, 'a', 'a').videos, 'a', removeQueued(q, 'a', 'a').lastId)), 'b');
});

test('the queue is kept for the evening, without the menus and the player addresses', () => {
    const data = {};
    const storage = { getItem: (k) => data[k] ?? null, setItem: (k, x) => { data[k] = x; }, removeItem: (k) => { delete data[k]; } };
    const item = { lockupViewModel: { contentId: 'a', rendererContext: { commandContext: {
        onTap: { innertubeCommand: { watchEndpoint: { videoId: 'a', watchEndpointSupportedOnesieConfig: { url: 'long' } } } },
        onLongPress: { innertubeCommand: {} },
    } } } };
    saveQueue({ videos: [item], lastVideoId: 'a' }, storage, 1000);
    assert.deepEqual(loadQueue(storage, 2000), { lastVideoId: 'a', videos: [{ lockupViewModel: { contentId: 'a', rendererContext: { commandContext: {
        onTap: { innertubeCommand: { watchEndpoint: { videoId: 'a' } } } } } } }] });
    assert.ok(item.lockupViewModel.rendererContext.commandContext.onLongPress, 'the queue in memory is not changed');
    const empty = { videos: [], lastVideoId: null };
    assert.deepEqual(loadQueue(storage, 1000 + 13 * 3600 * 1000), empty, 'the next day');
    assert.deepEqual(loadQueue(storage, 500), empty, 'the clock went back');
    data['tt-queue'] = '{broken';
    assert.deepEqual(loadQueue(storage, 2000), empty);
    saveQueue({ videos: [], lastVideoId: 'a' }, storage, 1000);
    assert.equal('tt-queue' in data, false);
});
