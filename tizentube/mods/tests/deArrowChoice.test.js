import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brandingStore } from '../utils/brandingStore.js';
import { brandedThumbnailTime, brandedTitle } from '../utils/deArrowChoice.js';

test('DeArrow lists the best title first, and marks words with ">" for its formatter', () => {
    const title = (text, votes, extra) => Object.assign({ title: text, votes, locked: false, original: false }, extra);
    assert.equal(brandedTitle({ titles: [title('Best', 0), title('Second', 0)] }), 'Best');
    assert.equal(brandedTitle({ titles: [title('Locked', -1, { locked: true }), title('Popular', 9)] }), 'Locked');
    assert.equal(brandedTitle({ titles: [title('Voted down', -1)] }), '');
    assert.equal(brandedTitle({ titles: [title('As it was', 3, { original: true })] }), '');
    assert.equal(brandedTitle({ titles: [title('>iPhone review: is 5 > 4 with >macOS', 1)] }), 'iPhone review: is 5 > 4 with macOS');
    assert.equal(brandedTitle({ titles: [] }), '');
    assert.equal(brandedTitle(null), '');
});

test('the thumbnail follows the same order, and falls back to the random time', () => {
    const at = (timestamp, votes, extra) => Object.assign({ timestamp, votes, locked: false, original: false }, extra);
    assert.equal(brandedThumbnailTime({ thumbnails: [at(10, 0), at(20, 0)] }), 10);
    assert.equal(brandedThumbnailTime({ thumbnails: [at(null, 2, { original: true })], randomTime: 0.5, videoDuration: 100 }), null);
    assert.equal(brandedThumbnailTime({ thumbnails: [at(10, -2)], randomTime: 0.5, videoDuration: 100 }), 50);
    assert.equal(brandedThumbnailTime({ thumbnails: [], randomTime: 0.5, videoDuration: null }), null);
});

test('a video without a DeArrow title is asked for once, and a server that fails gets a minute of rest', () => {
    let time = 1000;
    const store = brandingStore(() => 2, () => time);
    assert.equal(store.get('a'), undefined, 'has to be asked');
    store.answered('a', null);
    assert.equal(store.get('a'), null);
    store.answered('b', { titles: [] });
    assert.deepEqual(store.get('b'), { titles: [] });
    time += 61 * 60 * 1000;
    assert.equal(store.get('a'), undefined, 'asked again after an hour');

    store.answered('c', { c: 1 });
    store.answered('d', { d: 1 });
    assert.equal(store.get('b'), undefined, 'no more than the limit is kept');

    for (let i = 0; i < 3; i++) store.failed();
    store.answered('e', null);
    for (let i = 0; i < 3; i++) store.failed();
    assert.equal(store.get('f'), undefined, 'not in a row');
    store.failed();
    assert.equal(store.get('f'), null, 'resting');
    assert.deepEqual(store.get('d'), { d: 1 }, 'what is known is still used');
    time += 61 * 1000;
    assert.equal(store.get('f'), undefined);
});
