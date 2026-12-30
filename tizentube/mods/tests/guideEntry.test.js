import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guideEntryKey, movedInOrder } from '../utils/guideEntry.js';

test('guide entries get distinct keys, so Search and Shorts never collide', () => {
    assert.equal(guideEntryKey({ navigationEndpoint: { browseEndpoint: { browseId: 'FEsubscriptions' } } }), 'FEsubscriptions');
    assert.equal(guideEntryKey({ navigationEndpoint: { searchEndpoint: { query: '' } } }), 'search');
    assert.equal(guideEntryKey({ navigationEndpoint: { reelWatchEndpoint: { videoId: 'x' } } }), 'shorts');
    assert.equal(guideEntryKey({ navigationEndpoint: { watchEndpoint: {} } }), null);
    assert.equal(guideEntryKey(undefined), null);
    assert.equal(guideEntryKey({}), null);
});

test('sorting the sidebar moves past entries that the list does not show', () => {
    const order = ['search', 'FEother_profile', 'FElibrary', { browseId: 'UC1', title: 'Pinned' }, 'FEsubscriptions'];
    const shown = ['search', 'FElibrary', 'UC1', 'FEsubscriptions'];
    assert.deepEqual(movedInOrder(order, 'FElibrary', 'up', shown).filter((e) => e !== 'FEother_profile').map((e) => e.browseId || e), ['FElibrary', 'search', 'UC1', 'FEsubscriptions']);
    assert.deepEqual(movedInOrder(order, 'UC1', 'down', shown).slice(-1), [{ browseId: 'UC1', title: 'Pinned' }]);
    assert.equal(movedInOrder(order, 'search', 'up', shown), order);
    assert.equal(movedInOrder(['a', 'hidden'], 'a', 'down', ['a']).length, 2);
    assert.deepEqual(movedInOrder(['a', 'hidden'], 'a', 'down', ['a']), ['a', 'hidden']);
    assert.equal(movedInOrder(order, 'unknown', 'up', shown), order);
});
