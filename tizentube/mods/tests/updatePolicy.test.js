import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    CHECK_INTERVAL_MS,
    REMIND_LATER_SECONDS,
    assetSize,
    formatSize,
    isCheckDue,
    plainNotes,
    shouldAnnounce,
} from '../utils/updatePolicy.js';

const now = 1_800_000_000_000;

test('a check runs at most every 12 hours, waits out "remind me later", and survives a clock that went backwards', () => {
    assert.equal(isCheckDue({ now, lastCheck: 0 }), true);
    assert.equal(isCheckDue({ now }), true);
    assert.equal(isCheckDue({ now, lastCheck: now - 1000 }), false);
    assert.equal(isCheckDue({ now, lastCheck: now - CHECK_INTERVAL_MS - 1 }), true);
    assert.equal(isCheckDue({ now, lastCheck: now + 5000 }), true, 'a last check in the future is ignored');
    assert.equal(isCheckDue({ now, lastCheck: 0, remindUntilSeconds: Math.floor(now / 1000) + REMIND_LATER_SECONDS }), false);
    assert.equal(isCheckDue({ now, lastCheck: 0, remindUntilSeconds: Math.floor(now / 1000) - 1 }), true);
    assert.equal(isCheckDue({ now, lastCheck: 0, remindUntilSeconds: 0 }), true);
});

test('a skipped version is announced only by a manual check', () => {
    assert.equal(shouldAnnounce('2.4.0', '2.4.0', false), false);
    assert.equal(shouldAnnounce('2.4.0', '2.4.0', true), true);
    assert.equal(shouldAnnounce('2.4.1', '2.4.0', false), true, 'a newer version than the skipped one is announced');
    assert.equal(shouldAnnounce('2.4.0', '', false), true);
    assert.equal(shouldAnnounce('2.4.0', undefined, false), true);
});

test('release notes become readable plain text and are cut at a word', () => {
    const md =
        '## What changed\r\n\r\n- **Fixed** the [backup screen](https://x.test/a)\r\n* Added `ttrestore`\r\n\r\n\r\n\r\n```sh\nnpm test\n```\n<!-- hidden -->\n![shot](a.png)';
    assert.equal(plainNotes(md), 'What changed\n\n\u2022 Fixed the backup screen\n\u2022 Added ttrestore');
    assert.equal(plainNotes(undefined), '');
    assert.equal(plainNotes(null), '');
    const long = plainNotes('word '.repeat(400), 50);
    assert.ok(long.length <= 51 && long.endsWith('\u2026') && !/\s\u2026$/.test(long), long);
});

test('sizes and asset lookups', () => {
    assert.equal(formatSize(205 * 1024 * 1024), '205 MB');
    assert.equal(formatSize(5.5 * 1024 * 1024), '5.5 MB');
    assert.equal(formatSize(0), '');
    assert.equal(formatSize(undefined), '');
    assert.equal(formatSize(NaN), '');
    const assets = [{ browser_download_url: 'https://a/b.apk', size: 1234 }, { browser_download_url: 'https://a/c.apk' }];
    assert.equal(assetSize(assets, 'https://a/b.apk'), 1234);
    assert.equal(assetSize(assets, 'https://a/c.apk'), 0);
    assert.equal(assetSize(assets, 'https://nope'), 0);
    assert.equal(assetSize(undefined, 'x'), 0);
});
