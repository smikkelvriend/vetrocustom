import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recentVideos, withTitle, MAX_RECENT } from '../utils/recentVideos.js';

test('unfinished videos with a title, newest first', () => {
    let titles = {};
    for (const id of ['a', 'b', 'c']) titles = withTitle(titles, id, { title: 'Video ' + id, author: 'Maker', duration: 600.4 });
    assert.equal(withTitle(titles, 'd', {}), titles, 'no title yet');
    assert.deepEqual(recentVideos({ b: 40, x: 50, a: 90 }, titles), [
        { id: 'a', seconds: 90, title: 'Video a', author: 'Maker', duration: 600 },
        { id: 'b', seconds: 40, title: 'Video b', author: 'Maker', duration: 600 },
    ]);
    assert.deepEqual(recentVideos(undefined, titles), []);
    for (let i = 0; i < 30; i++) titles = withTitle(titles, 'v' + i, { title: 't'.repeat(500) });
    assert.equal(Object.keys(titles).length, 12);
    assert.equal(titles.v29.title.length, 100);
    assert.equal(recentVideos(Object.fromEntries(Object.keys(titles).map((id) => [id, 40])), titles).length, MAX_RECENT);
});
