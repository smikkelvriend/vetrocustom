import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { t } from '../translations/t.js';

test('t() looks up dotted keys, fills placeholders and picks plural forms', () => {
    assert.equal(t('welcomeMsg.title'), 'TizenTube');
    assert.equal(t('toasts.channelBlocked', { name: 'Ann' }).includes('Ann'), true);
    assert.equal(t('settings.options.uiSettings.options.hiddenVideos.count', { count: 1 }), '1 video hidden');
    assert.equal(t('settings.options.uiSettings.options.hiddenVideos.count', { count: 3 }), '3 videos hidden');
    assert.equal(t('settings.options.uiSettings.options.hiddenVideos.count', { count: 0 }), '0 videos hidden');
    assert.equal(t('settings.options.time.seconds', { count: 5 }), '5 seconds', 'a plain key still works with a count');
});

test('t() never throws: unknown keys return the key, unknown placeholders stay, odd input is tolerated', () => {
    assert.equal(t('no.such.key'), 'no.such.key');
    assert.equal(t('welcomeMsg'), 'welcomeMsg', 'a branch is not a string');
    assert.equal(t('constructor'), 'constructor');
    assert.equal(t('toasts.channelBlocked', {}).includes('{{name}}'), true);
    assert.equal(t('welcomeMsg.title', null), 'TizenTube');
});

test('every t(...) key used in the source exists in English', () => {
    const files = ['resolveCommand.js', 'ui/ytUI.js', 'ui/customYTSettings.js', 'ui/ui.js', 'ui/settings.js', 'ui/speedUI.js',
        'ui/sidebarModification.js', 'ui/customUI.js', 'features/sponsorblock.js', 'features/adblock.js', 'features/updateDownload.js',
        'features/moreSubtitles.js', 'features/playbackExtras.js', 'features/updater.js', 'features/pinLock.js', 'features/watchLaterCleanup.js', 'ui/customGuideAction.js'];
    const missing = [];
    for (const file of files) {
        const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
        for (const m of source.matchAll(/\bt\('([A-Za-z0-9_.]+)'/g)) {
            const key = m[1];
            if (t(key) === key && t(key + '_other', { count: 2 }) === key + '_other' && t(key, { count: 2 }) === key) missing.push(`${file}: ${key}`);
        }
    }
    assert.deepEqual(missing, []);
});
