import assert from 'node:assert/strict';
import { test } from 'node:test';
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
