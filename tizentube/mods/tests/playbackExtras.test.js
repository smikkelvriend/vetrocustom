import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCount, formatEndTime, videoIdFromLocation } from '../utils/playbackFormat.js';

test('end time follows the remaining playback, including a faster rate already applied by the caller', () => {
    const now = new Date(2026, 10, 17, 21, 10, 0);
    assert.equal(formatEndTime(now, 31 * 60, false), '21:41');
    assert.equal(formatEndTime(now, 2 * 60 * 60, true), '11:10 PM');
    assert.equal(formatEndTime(now, NaN, false), '');
});

test('counts and video ids are formatted the same on Tizen and Android TV', () => {
    assert.equal(formatCount(980), '980');
    assert.equal(formatCount(1500), '1.5K');
    assert.equal(formatCount(2000000), '2M');
    assert.equal(formatCount(-1), '');
    assert.equal(videoIdFromLocation('#/watch?v=dQw4w9WgXcQ', ''), 'dQw4w9WgXcQ');
    assert.equal(videoIdFromLocation('', '?v=abcdefghijk&t=10'), 'abcdefghijk');
    assert.equal(videoIdFromLocation('#/', ''), '');
});

test('the end-time and like/dislike overlay is gone, not merely switched off', async () => {
    const { readFileSync } = await import('node:fs');
    const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
    const extras = read('../features/playbackExtras.js');
    for (const gone of ['returnyoutubedislike', 'player.endsAt', 'player.likes', 'tizentube-end-time', 'tizentube-dislikes']) {
        assert.ok(!extras.includes(gone), `playbackExtras.js still has ${gone}`);
    }
    for (const file of ['../ui/settings.js', '../ui/settingsLayout.js', '../config.js']) {
        const source = read(file);
        assert.ok(!source.includes('showVideoEndTime'), `${file} still offers showVideoEndTime`);
        assert.ok(!source.includes('showDislikes'), `${file} still offers showDislikes`);
    }
});

test('the sleep timer resumes only when its end is still to come, never from the start the next day', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('../features/playbackExtras.js', import.meta.url), 'utf8');
    const body = /export function resumedSleep\(stored, now\) \{([\s\S]*?)\n\}/.exec(source)[1];
    const resumedSleep = new Function('stored', 'now', body);
    assert.equal(resumedSleep('5000', 1000), 5000);
    assert.equal(resumedSleep('5000', 6000), 0);
    assert.equal(resumedSleep(null, 6000), 0);
    assert.equal(resumedSleep('x', 6000), 0);
    assert.match(source, /else if \(configRead\('sleepTimerMinutes'\)\) configWrite\('sleepTimerMinutes', 0\)/);
});
