import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../..');
const { readZip, writeZip, crc32, stored } = require(path.join(root, 'scripts/lib/zip.js'));

function makeApk(files) {
    return writeZip(Object.entries(files).map(([name, data]) => {
        const body = Buffer.from(data);
        return { name: Buffer.from(name), comment: Buffer.alloc(0), method: 0, flags: 0, time: 0, date: 0x21,
            versionMade: 20, versionNeeded: 20, externalAttr: 0, uncompressedSize: body.length, crc: crc32(body), compressed: body };
    }));
}

function mergeFiles(a, b) {
    const dir = mkdtempSync(path.join(tmpdir(), 'merge-'));
    try {
        writeFileSync(path.join(dir, 'a.apk'), makeApk(a));
        writeFileSync(path.join(dir, 'b.apk'), makeApk(b));
        execFileSync('node', [path.join(root, 'scripts/merge-abis.js'), path.join(dir, 'a.apk'), path.join(dir, 'b.apk'), path.join(dir, 'out.apk')], { stdio: 'pipe' });
        return readZip(readFileSync(path.join(dir, 'out.apk')));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

const shared = { 'AndroidManifest.xml': 'manifest', 'classes.dex': 'dex1', 'classes2.dex': 'dex2-a' };

test('merging keeps both ABIs and every shared file', () => {
    const out = mergeFiles({ ...shared, 'lib/arm64-v8a/libchrobalt.so': '64' }, { ...shared, 'classes2.dex': 'dex2-b', 'lib/armeabi-v7a/libchrobalt.so': '32' });
    assert.deepEqual(out.map((e) => e.name.toString()).sort(),
        ['AndroidManifest.xml', 'classes.dex', 'classes2.dex', 'lib/arm64-v8a/libchrobalt.so', 'lib/armeabi-v7a/libchrobalt.so']);
    assert.equal(stored(out.find((e) => e.name.toString() === 'classes2.dex')).toString(), 'dex2-a', 'the first APK wins');
});

test('the merged archive keeps valid checksums for untouched files', () => {
    const out = mergeFiles({ ...shared, 'lib/arm64-v8a/x.so': '64' }, { ...shared, 'lib/armeabi-v7a/x.so': '32' });
    for (const entry of out) assert.equal(entry.crc, crc32(stored(entry)), entry.name.toString());
});

test('APKs that differ outside the native libraries are refused', () => {
    assert.throws(() => mergeFiles({ ...shared, 'lib/arm64-v8a/x.so': '64' }, { ...shared, 'classes.dex': 'other', 'lib/armeabi-v7a/x.so': '32' }), /classes\.dex differs/);
    assert.throws(() => mergeFiles({ ...shared, 'lib/arm64-v8a/x.so': '64' }, { ...shared, 'extra.txt': 'x', 'lib/armeabi-v7a/x.so': '32' }), /only exists/);
});

test('two APKs for the same ABI are refused', () => {
    assert.throws(() => mergeFiles({ ...shared, 'lib/arm64-v8a/x.so': '64' }, { ...shared, 'lib/arm64-v8a/x.so': '64' }), /adds no native libraries/);
});
