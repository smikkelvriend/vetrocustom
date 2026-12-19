import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guideEntryKey } from '../utils/guideEntry.js';

test('guide entries get distinct keys, so Search and Shorts never collide', () => {
    assert.equal(guideEntryKey({ navigationEndpoint: { browseEndpoint: { browseId: 'FEsubscriptions' } } }), 'FEsubscriptions');
    assert.equal(guideEntryKey({ navigationEndpoint: { searchEndpoint: { query: '' } } }), 'search');
    assert.equal(guideEntryKey({ navigationEndpoint: { reelWatchEndpoint: { videoId: 'x' } } }), 'shorts');
    assert.equal(guideEntryKey({ navigationEndpoint: { watchEndpoint: {} } }), null);
    assert.equal(guideEntryKey(undefined), null);
    assert.equal(guideEntryKey({}), null);
});
