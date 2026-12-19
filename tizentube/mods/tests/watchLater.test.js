import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWatchLaterPlayback } from '../utils/watchLater.js';

test('Watch Later playback is recognised from the video data or the address', () => {
    assert.equal(isWatchLaterPlayback({ list: 'WL' }, ''), true);
    assert.equal(isWatchLaterPlayback({ playlist_id: 'WL' }, ''), true);
    assert.equal(isWatchLaterPlayback({ playlistId: 'WL' }, ''), true);
    assert.equal(isWatchLaterPlayback({}, 'https://www.youtube.com/tv#/watch?v=a&list=WL&t=1'), true);
    assert.equal(isWatchLaterPlayback({}, 'https://www.youtube.com/tv#/watch?list=WL'), true);
});

test('Watch Later playback is not guessed for other lists, look-alikes or missing data', () => {
    assert.equal(isWatchLaterPlayback({ list: 'PLWL' }, ''), false);
    assert.equal(isWatchLaterPlayback({}, 'https://www.youtube.com/tv#/watch?list=WLX'), false);
    assert.equal(isWatchLaterPlayback({}, 'https://www.youtube.com/tv#/watch?v=a&playlist=WL'), false);
    for (const empty of [null, undefined, {}, '']) assert.equal(isWatchLaterPlayback(empty, empty), false);
});
