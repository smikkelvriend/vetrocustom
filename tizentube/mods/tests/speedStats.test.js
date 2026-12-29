import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addTo, emptyStats, readStats, speedLines, startTimes } from '../utils/speedStats.js';
import { t, setDictionary } from '../translations/t.js';

test('a start is split into its parts, and the parts add up', () => {
    const times = startTimes({ launch: 1000, service: 1600, page: 2000, script: 3500, home: 5000 });
    assert.deepEqual(times, { total: 4000, service: 600, network: 400, script: 1500, home: 1500 });
    assert.equal(times.service + times.network + times.script + times.home, times.total);
});

test('without times of the start page (debug mode, a reload, an older service) it counts from YouTube\'s page', () => {
    const page = { page: 2000, script: 3500, home: 5000 };
    const alone = { total: 3000, script: 1500, home: 1500 };
    assert.deepEqual(startTimes(page), alone);
    assert.deepEqual(startTimes({ launch: 1000, service: 0, ...page }), alone);
    assert.deepEqual(startTimes({ launch: 1000, service: 1500, page: 900000, script: 901000, home: 902000 }), { total: 2000, script: 1000, home: 1000 });
    assert.equal(startTimes({ page: 5000, script: 4000, home: 6000 }), null, 'a clock that was set back is no measurement');
});

test('only the last measurements are kept, and damaged storage is not a problem', () => {
    let stats = emptyStats();
    for (let i = 1; i <= 25; i++) stats = addTo(stats, 'videos', i);
    assert.equal(stats.videos.length, 20);
    assert.equal(stats.videos[19], 25);
    assert.deepEqual(readStats(JSON.stringify(stats)), stats);
    for (const text of ['null', '{"starts":5}', '{broken', '[]']) assert.deepEqual(readStats(text), emptyStats());
});

test('the screen tells the last start, its parts and the averages', () => {
    setDictionary(null);
    assert.deepEqual(speedLines(emptyStats(), t), [t('speed.none')]);
    const stats = { starts: [{ total: 6000, script: 2000, home: 4000 }, { total: 4000, service: 600, network: 400, script: 1500, home: 1500 }], videos: [1000, 2000], pages: [450] };
    const lines = speedLines(stats, t);
    assert.equal(lines.length, 8);
    assert.match(lines[0], /4\.0 s/);
    assert.match(lines[1], /^- .*0\.6 s/);
    assert.match(lines[5], /5\.0 s \(last 2\)/);
    assert.match(lines[6], /1\.5 s/);
    assert.ok(lines.every((line) => !line.includes('{{')));
});
