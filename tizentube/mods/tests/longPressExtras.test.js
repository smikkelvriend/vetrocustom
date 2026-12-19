import test from 'node:test';
import assert from 'node:assert/strict';
import { longPressExtras } from '../utils/longPressExtras.js';

const actions = (list) => list.map((e) => e.action);

test('all extras when the channel id is known', () => {
    const list = longPressExtras({ videoId: 'v', item: { a: 1 }, channel: { id: 'UC1', name: 'N' } });
    assert.deepEqual(actions(list), ['PLAY_NEXT', 'SHARE_VIDEO', 'HIDE_VIDEO', 'SUBSCRIBE', 'UNSUBSCRIBE']);
    assert.equal(list[3].parameters.id, 'UC1');
});

test('no subscribe entries for a channel known only by name, or none at all', () => {
    assert.deepEqual(actions(longPressExtras({ videoId: 'v', item: {}, channel: { name: 'N' } })), ['PLAY_NEXT', 'SHARE_VIDEO', 'HIDE_VIDEO']);
    assert.deepEqual(actions(longPressExtras({ videoId: 'v', item: {}, channel: null })), ['PLAY_NEXT', 'SHARE_VIDEO', 'HIDE_VIDEO']);
});

test('entries that need a video id are left out without one', () => {
    assert.deepEqual(actions(longPressExtras({ videoId: null, item: {}, channel: { id: 'UC1' } })), ['PLAY_NEXT', 'SUBSCRIBE', 'UNSUBSCRIBE']);
});
