import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('every launch-page option has an English label', async () => {
    const en = (await import('../translations/en.js')).default;
    const source = readFileSync(new URL('../ui/settings.js', import.meta.url), 'utf8');
    const block = source.slice(source.indexOf('const LAUNCH_PAGES'), source.indexOf('];', source.indexOf('const LAUNCH_PAGES')));
    const keys = [...block.matchAll(/^\s+\['(\w+)'/gm)].map(m => m[1]);
    assert.equal(keys.length, 12);
    const labels = en.settings.options.uiSettings.options.categories;
    for (const key of keys) assert.equal(typeof labels[key], 'string', `missing label for ${key}`);
});
