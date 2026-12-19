import test from 'node:test';
import assert from 'node:assert/strict';
import { readTimeBadge, removeByType } from '../utils/contentFilter.js';

const tile = (style, text) => ({ tileRenderer: { header: { tileHeaderRenderer: { thumbnailOverlays: [{ thumbnailOverlayTimeStatusRenderer: { style, text: { simpleText: text } } }] } } } });
const lockup = (text) => ({ lockupViewModel: { contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges: [{ thumbnailBadgeViewModel: { text } }] } }] } } } });

test('reads length and live state from both tile layouts', () => {
    assert.deepEqual(readTimeBadge(tile('DEFAULT', '3:05')), { live: false, seconds: 185 });
    assert.deepEqual(readTimeBadge(tile('DEFAULT', '1:02:03')), { live: false, seconds: 3723 });
    assert.equal(readTimeBadge(tile('LIVE', 'LIVE')).live, true);
    assert.equal(readTimeBadge(tile('UPCOMING', '')).live, true);
    assert.deepEqual(readTimeBadge(lockup('12:00')), { live: false, seconds: 720 });
    assert.equal(readTimeBadge(lockup('LIVE')).live, true);
    assert.deepEqual(readTimeBadge({}), { live: false, seconds: 0 });
    assert.deepEqual(readTimeBadge(tile('DEFAULT', 'garbage')), { live: false, seconds: 0 });
});

test('filters nothing unless asked, and never throws on odd input', () => {
    const items = [tile('LIVE', 'LIVE'), tile('DEFAULT', '1:00'), { shelfRenderer: {} }, null];
    assert.equal(removeByType(items), items);
    assert.equal(removeByType(undefined, { hideLive: true }), undefined);
    assert.equal(removeByType(items, { hideLive: true }).length, 3);
});

test('hides live streams and under-4-minute videos separately', () => {
    const live = tile('LIVE', 'LIVE'), short = tile('DEFAULT', '3:59'), exact = lockup('4:00'), none = tile('DEFAULT', '');
    assert.deepEqual(removeByType([live, short, exact, none], { hideShort: true }), [live, exact, none]);
    assert.deepEqual(removeByType([live, short, exact, none], { hideLive: true }), [short, exact, none]);
});

import { isHomeHash } from '../utils/contentFilter.js';

test('home page detection', () => {
    for (const h of ['', '#', '#/', '#/browse?c=FEwhat_to_watch']) assert.equal(isHomeHash(h), true, h);
    for (const h of ['#/browse?c=FEsubscriptions', '#/results?search_query=x', '#/watch?v=1']) assert.equal(isHomeHash(h), false, h);
    assert.equal(isHomeHash(undefined), true);
});
