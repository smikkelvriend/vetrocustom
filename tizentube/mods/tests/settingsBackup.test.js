import assert from 'node:assert/strict';
import { test } from 'node:test';

const quiet = { log() {}, info() {}, warn() {}, error() {} };

async function withConfig(stored, run) {
    globalThis.window = { localStorage: { 'ytaf-configuration': JSON.stringify(stored) } };
    const realConsole = globalThis.console;
    globalThis.console = Object.assign(Object.create(realConsole), quiet);
    try {
        const config = await import('../config.js');
        const backup = await import('../utils/settingsBackup.js');
        await run(config, backup);
    } finally {
        globalThis.console = realConsole;
        delete globalThis.window;
    }
}

const encode = (obj) => 'tt1.' + Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');

test('a backup holds only changed settings and restores them, including non-ASCII text', async () => {
    await withConfig({}, async ({ configWrite, configRead }, { exportSettings, importSettings }) => {
        configWrite('enableAdBlock', false);
        configWrite('progressBarColor', 'red');
        configWrite('blockedChannelNames', { 'id:UC1': 'Café ☕' });
        const code = exportSettings();
        assert.ok(code.startsWith('tt1.'));
        const payload = JSON.parse(Buffer.from(code.slice(4), 'base64url').toString('utf8'));
        assert.deepEqual(Object.keys(payload).sort(), ['blockedChannelNames', 'enableAdBlock', 'progressBarColor']);

        configWrite('enableAdBlock', true);
        configWrite('progressBarColor', '');
        configWrite('blockedChannelNames', {});
        const result = importSettings(code);
        assert.equal(result.ok, true);
        assert.equal(configRead('enableAdBlock'), false);
        assert.equal(configRead('progressBarColor'), 'red');
        assert.equal(configRead('blockedChannelNames')['id:UC1'], 'Café ☕');
    });
});

test('settings without a default come back too: the start page and the subtitle style', async () => {
    await withConfig({}, async ({ configWrite, configRead, defaultConfig }, { exportSettings, importSettings }) => {
        const page = JSON.stringify({ browseEndpoint: { browseId: 'FEsubscriptions' } });
        configWrite('launchToOnStartup', page);
        configWrite('captionStyleSettings', { fontSizeIncrement: 2 });
        const code = exportSettings();
        configWrite('launchToOnStartup', null);
        configWrite('captionStyleSettings', null);
        assert.deepEqual(importSettings(code).skipped, []);
        assert.equal(configRead('launchToOnStartup'), page);
        assert.deepEqual(configRead('captionStyleSettings'), { fontSizeIncrement: 2 });
        assert.deepEqual(importSettings(encode({ launchToOnStartup: { a: 1 }, captionStyleSettings: 'big' })).applied, []);
        // A new setting with a null default has to say what it holds, or a backup would drop it without a word.
        const samples = { launchToOnStartup: page, captionStyleSettings: {} };
        for (const key of Object.keys(defaultConfig).filter((k) => defaultConfig[k] === null)) {
            assert.deepEqual(importSettings(encode({ [key]: samples[key] })).applied, [key]);
        }
        configWrite('launchToOnStartup', null);
        configWrite('captionStyleSettings', null);
    });
});

test('importing ignores unknown keys, wrong types, per-device keys and prototype pollution, and never throws', async () => {
    await withConfig({}, async ({ configRead, configWrite }, { importSettings }) => {
        configWrite('enableAdBlock', true); // config is shared module state between tests
        configWrite('enableClock', false);
        const result = importSettings(encode({
            enableAdBlock: 'yes',            // wrong type
            videoSpeed: 'fast',              // wrong type
            blockedChannels: { a: 1 },       // object where an array is expected
            lastAnnouncementCheck: 5,        // per-device
            notASetting: true,               // unknown
            enableClock: true,               // valid
        }));
        assert.equal(result.ok, true);
        assert.deepEqual(result.applied, ['enableClock']);
        assert.equal(result.skipped.length, 5);
        assert.equal(configRead('enableAdBlock'), true);
        assert.equal(configRead('enableClock'), true);

        const polluted = importSettings('tt1.' + Buffer.from('{"__proto__":{"polluted":true},"constructor":1}').toString('base64url'));
        assert.equal(({}).polluted, undefined);
        assert.equal(polluted.applied.length, 0);

        for (const bad of [undefined, null, '', 'garbage', 'tt1.', 'tt1.!!!', 'tt1.' + Buffer.from('[1,2]').toString('base64url'), 'tt2.abc']) {
            assert.equal(importSettings(bad).ok, false, String(bad));
        }
    });
});

test('a launch parameter is found in the query or the hash and decoded', async () => {
    await withConfig({}, async (_, { readLaunchCode }) => {
        assert.equal(readLaunchCode({ search: '?a=1&ttSettings=tt1.abc', hash: '' }), 'tt1.abc');
        assert.equal(readLaunchCode({ search: '', hash: '#/browse?ttSettings=tt1.x%2By' }), 'tt1.x+y');
        assert.equal(readLaunchCode({ search: '?a=1', hash: '' }), null);
        assert.equal(readLaunchCode({ search: '?ttSettings=%E0%A4%A', hash: '' }), null);
        assert.equal(readLaunchCode(undefined), null);
    });
});

test('replacing the settings also brings back defaults, and an unreadable code changes nothing', async () => {
    await withConfig({}, async ({ configWrite, configRead }, { exportSettings, replaceSettings }) => {
        configWrite('enableAdBlock', false);
        configWrite('enableClock', false);
        const code = exportSettings();
        configWrite('enableAdBlock', true);
        configWrite('enableClock', true);
        configWrite('resumePositions', { a: 1 });
        const now = exportSettings();
        assert.equal(replaceSettings('tt1.nonsense', ['resumePositions']), 0);
        assert.equal(exportSettings(), now);
        assert.ok(replaceSettings(code, ['resumePositions']) > 0);
        assert.deepEqual([configRead('enableAdBlock'), configRead('enableClock'), configRead('resumePositions')], [false, false, { a: 1 }]);
    });
});
