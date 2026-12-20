import assert from 'node:assert/strict';
import { test } from 'node:test';

async function load() {
    globalThis.window = { localStorage: { 'ytaf-configuration': '{}' } };
    const realConsole = globalThis.console;
    globalThis.console = Object.assign(Object.create(realConsole), { log() {}, info() {}, warn() {}, error() {} });
    const config = await import('../config.js');
    const search = await import('../utils/searchRestore.js');
    return { config, search, restore: () => { globalThis.console = realConsole; delete globalThis.window; } };
}

const code = (obj) => 'tt1.' + Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');

test('only exact restore commands are recognised, ordinary searches never are', async () => {
    const { search, restore } = await load();
    try {
        assert.deepEqual(search.parseRestoreQuery(' tt1.abc_-9 '), { code: 'tt1.abc_-9' });
        assert.deepEqual(search.parseRestoreQuery('ttrestore https://example.com/a.txt'), { url: 'https://example.com/a.txt' });
        assert.deepEqual(search.parseRestoreQuery('TTRESTORE   http://x.y/z'), { url: 'http://x.y/z' });
        assert.deepEqual(search.parseRestoreQuery('tt1.abc def\n ghi'), { code: 'tt1.abcdefghi' }, 'the code is shown in groups, so spaces are ignored');
        for (const q of ['tt1', 'tt1.', 'cats', 'tt1.abc!', 'ttrestore', 'ttrestore ftp://x', 'ttrestore https://a b', 'my tt1.abc', '', null, undefined, 5]) {
            assert.equal(search.parseRestoreQuery(q), null, String(q));
        }
    } finally { restore(); }
});

test('typing a backup code applies it once, even if the request is serialized twice', async () => {
    const { config, search, restore } = await load();
    try {
        const notes = [];
        const io = { fetchText: () => Promise.reject(new Error('unused')), notify: (ok, r) => notes.push([ok, r.applied.length]) };
        const q = code({ enableClock: true, notASetting: 1 });
        assert.equal(search.restoreFromQuery(q, io), true);
        assert.equal(search.restoreFromQuery(q, io), true);
        assert.equal(config.configRead('enableClock'), true);
        assert.deepEqual(notes, [[true, 1]], 'applied and announced exactly once');
        assert.equal(search.restoreFromQuery('cats', io), false);
        assert.equal(notes.length, 1);
    } finally { restore(); }
});

test('a restore link fetches the code, applies it, and reports failures', async () => {
    const { config, search, restore } = await load();
    try {
        config.configWrite('hideRelatedVideosPlayer', true);
        const notes = [];
        const wait = () => new Promise((r) => setTimeout(r, 10));
        search.restoreFromQuery('ttrestore https://ok.example/a', {
            fetchText: async () => '\n' + code({ hideRelatedVideosPlayer: false }) + '\n',
            notify: (ok) => notes.push(ok),
        });
        await wait();
        assert.equal(config.configRead('hideRelatedVideosPlayer'), false);
        assert.deepEqual(notes, [true]);

        search.restoreFromQuery('ttrestore https://down.example/b', { fetchText: async () => { throw new Error('offline'); }, notify: (ok) => notes.push(ok) });
        search.restoreFromQuery('ttrestore https://junk.example/c', { fetchText: async () => 'not a code', notify: (ok) => notes.push(ok) });
        search.restoreFromQuery('ttrestore https://huge.example/d', { fetchText: async () => 'x'.repeat(200001), notify: (ok) => notes.push(ok) });
        await wait();
        assert.deepEqual(notes, [true, false, false, false]);
    } finally { restore(); }
});
