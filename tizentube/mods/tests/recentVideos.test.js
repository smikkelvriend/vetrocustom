import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchForVideo } from '../utils/wantedVideo.js';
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

test('a video sent to the app opens once YouTube is there, and not when it is already on', async () => {
    let wanted = null; let ready = false; let address = 'http://localhost:8100/tv#/'; let hidden = false; let asked = 0;
    const opened = []; let timers = [];
    const tick = async () => { const now = timers; timers = []; now.forEach((fn) => fn()); await new Promise((r) => setImmediate(r)); };
    const start = (ask) => watchForVideo({
        ask: ask || (() => { asked++; const v = wanted; wanted = null; return Promise.resolve(v); }),
        open: (id) => { if (ready) opened.push(id); return ready; },
        address: () => address, hidden: () => hidden, later: (fn) => { timers.push(fn); },
    });
    wanted = 'aaaaaaaaaaa';
    start();
    await tick(); await tick();
    assert.deepEqual(opened, []);
    ready = true;
    await tick();
    assert.deepEqual(opened, ['aaaaaaaaaaa']);
    wanted = 'bbbbbbbbbbb'; address = 'http://localhost:8100/tv#/watch?v=bbbbbbbbbbb';
    await tick(); await tick();
    assert.equal(opened.length, 1, 'already on it');
    hidden = true; asked = 0;
    await tick(); await tick();
    assert.equal(asked, 0, 'does not ask in the background');
    timers = []; let calls = 0;
    const look = start(() => { calls++; return Promise.reject(new Error('404')); });
    await tick(); await tick(); await look();
    assert.deepEqual([calls, timers.length], [1, 0], 'an older service is asked once');
});
