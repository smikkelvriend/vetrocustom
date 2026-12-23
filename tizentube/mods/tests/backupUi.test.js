import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCode, GROUP, GROUPS_PER_LINE } from '../utils/backupLayout.js';
import { qrDataUrl, targetSize, MIN_CELL } from '../utils/qr.js';

const LONG = 'tt1.' + 'AbC-_9'.repeat(200);

test('a backup code is split into short groups and lines, and nothing is lost or added', () => {
    const lines = formatCode(LONG);
    const widest = GROUP * GROUPS_PER_LINE + (GROUPS_PER_LINE - 1);
    for (const line of lines) assert.ok(line.length <= widest, `line too wide: ${line.length}`);
    assert.equal(lines.join('').replace(/\s+/g, ''), LONG);
    assert.deepEqual(formatCode(''), []);
    assert.deepEqual(formatCode(null), []);
    assert.deepEqual(formatCode('tt1.abc'), ['tt1.ab c']);
});

test('the grouped code can be typed back in, spaces and line breaks included', async () => {
    globalThis.window = { localStorage: { 'ytaf-configuration': '{}' } };
    const { parseRestoreQuery } = await import('../utils/searchRestore.js');
    const typed = formatCode(LONG).join('  \n ');
    assert.deepEqual(parseRestoreQuery(typed), { code: LONG });
    assert.deepEqual(parseRestoreQuery(LONG), { code: LONG });
    assert.equal(parseRestoreQuery('hello world'), null);
    assert.equal(parseRestoreQuery('tt1.bad code!'), null);
    delete globalThis.window;
});

test('QR size follows the screen, from small windows to 4K', () => {
    assert.equal(targetSize(1920, 1080), 360);
    assert.equal(targetSize(3840, 2160), 360);
    assert.equal(targetSize(1280, 720), 288);
    assert.equal(targetSize(640, 360), 200);
    assert.equal(targetSize(undefined, undefined), 360);
});

function pngSize(dataUrl) {
    // createDataURL gives a GIF: width and height are little-endian 16-bit at bytes 6 and 8.
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
}

test('QR codes never exceed the target size, whatever the amount of data', () => {
    for (const size of [200, 288, 360]) {
        for (const length of [20, 120, 400]) {
            const url = qrDataUrl('x'.repeat(length), { level: 'L', size });
            if (url === null) continue;
            const { width, height } = pngSize(url);
            assert.ok(width <= size && height <= size, `${length} chars at ${size}: ${width}x${height}`);
            assert.equal(width, height);
        }
    }
});

test('a short link gets large cells and a huge payload is refused instead of drawn unreadably', () => {
    const small = pngSize(qrDataUrl('https://example.com', { level: 'M', size: 360 }));
    assert.ok(small.width >= 200, 'short links stay big');
    assert.equal(qrDataUrl('x'.repeat(2500), { level: 'L', size: 360 }), null);
    assert.equal(qrDataUrl('x'.repeat(2500), { level: 'L', size: 360 }) === null, true);
    assert.ok(MIN_CELL >= 3);
});

test('a QR code is never put in the text pane, which cannot draw it', () => {
    const source = readFileSync(new URL('../resolveCommand.js', import.meta.url), 'utf8');
    assert.match(source, /overlayPanelItemListRenderer\(items\), 'tt-share-modal'/);
    assert.match(source, /QrCodeRenderer\(qrUrl\)\s+\]\), 'tt-settings-backup-modal'/);
    assert.match(source, /scrollPaneRenderer\(lines\), 'tt-settings-backup-code-modal'/);
});
