import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recommendedForNewInstall } from '../utils/recommendedDefaults.js';

// config.js reads window.localStorage when it loads.
async function loadDefaults() {
    globalThis.window = { localStorage: { 'ytaf-configuration': '{}' } };
    try { return (await import('../config.js')).defaultConfig; } finally { delete globalThis.window; }
}

test('the first-run preset only touches lean TVs and only known settings', async () => {
    const defaultConfig = await loadDefaults();
    assert.deepEqual(recommendedForNewInstall('balanced'), {});
    assert.deepEqual(recommendedForNewInstall('full'), {});
    assert.deepEqual(recommendedForNewInstall(undefined), {});
    const lean = recommendedForNewInstall('lean');
    assert.ok(Object.keys(lean).length > 0);
    for (const key of Object.keys(lean)) {
        assert.ok(key in defaultConfig, `${key} must be a real setting`);
        assert.equal(typeof lean[key], typeof defaultConfig[key], `${key} keeps its type`);
    }
});

test('every feature added in this branch is off or neutral by default', async () => {
    const defaultConfig = await loadDefaults();
    assert.equal(defaultConfig.resetSpeedEachVideo, false);
    assert.equal(defaultConfig.formatPriority, 'codec', 'same behaviour as before the setting existed');
    assert.equal(defaultConfig.enableShorts, true, 'hiding Shorts in grids only applies once the user hides Shorts');
});
