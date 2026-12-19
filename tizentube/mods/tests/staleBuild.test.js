import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { newerVersion } from '../utils/staleBuild.js';

test('a newer repository version is reported, an equal or older one is not', () => {
    assert.equal(newerVersion('2.3.0', '2.3.1'), '2.3.1');
    assert.equal(newerVersion('2.3.0', '2.10.0'), '2.10.0');
    assert.equal(newerVersion('2.3.0', '2.3.0'), null);
    assert.equal(newerVersion('2.3.1', '2.3.0'), null);
    assert.equal(newerVersion('dev', '9.9.9'), null);
    assert.equal(newerVersion('2.3.0', undefined), null);
    assert.equal(newerVersion('2.3.0', 'garbage'), null);
});

test('the built bundle carries the package version, so a stale dist cannot pass for a release', () => {
    const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
    const bundle = readFileSync(new URL('../../dist/userScript.js', import.meta.url), 'utf8');
    assert.ok(bundle.includes(`"${version}"`), `dist/userScript.js does not contain "${version}"`);
});
