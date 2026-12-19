import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { acceptable, compare, flatten, placeholderSet } from '../../scripts/lib/langFiles.mjs';
import { run } from '../../scripts/lang.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));

test('flatten joins keys with dots and skips meta keys', () => {
    assert.deepEqual(flatten({ __enHash: 'x', a: { b: 'one', c: { d: 'two' } }, e: 'three' }), { 'a.b': 'one', 'a.c.d': 'two', e: 'three' });
});

test('placeholders are compared as a set, ignoring spacing and order', () => {
    assert.equal(placeholderSet('{{a}} and {{ b }}'), placeholderSet('{{b}} und {{a}}'));
    assert.notEqual(placeholderSet('{{a}}'), placeholderSet('a'));
});

test('acceptable() needs real text with the same placeholders', () => {
    assert.ok(acceptable('Hi {{name}}', 'Salut {{name}}'));
    assert.ok(!acceptable('Hi {{name}}', 'Salut'));
    assert.ok(!acceptable('Hi', '   '));
    assert.ok(!acceptable('Hi', 5));
});

test('compare() lists unknown, damaged and missing keys', () => {
    const result = compare({ a: 'A {{x}}', b: 'B', c: 'C' }, { a: 'A', b: 'b', z: 'Z' });
    assert.deepEqual(result, { unknown: ['z'], bad: ['a'], missing: ['c'] });
});

test('stamping writes __enHash and a manifest, and --check changes nothing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tube-lang-'));
    try {
        for (const path of ['mods/translations', 'package.json']) cpSync(join(repo, path), join(dir, path), { recursive: true });
        mkdirSync(join(dir, 'lang'));
        writeFileSync(join(dir, 'lang/fr.json'), JSON.stringify({ common: { back: 'Retour' } }));
        const before = readFileSync(join(dir, 'lang/fr.json'), 'utf8');
        const checked = await run({ dir, checkOnly: true });
        assert.equal(readFileSync(join(dir, 'lang/fr.json'), 'utf8'), before);
        assert.ok(!existsSync(join(dir, 'lang/manifest.json')));
        const fr = checked.report.find((r) => r.code === 'fr');
        assert.equal(fr.strings, 1);
        assert.ok(fr.missing.length > 100);
        await run({ dir });
        const stamped = JSON.parse(readFileSync(join(dir, 'lang/fr.json'), 'utf8'));
        assert.equal(stamped.common.back, 'Retour');
        assert.match(stamped.__enHash, /^[0-9a-f]+$/);
        const manifest = JSON.parse(readFileSync(join(dir, 'lang/manifest.json'), 'utf8'));
        assert.deepEqual(manifest.languages, [{ code: 'fr', strings: 1 }]);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('every published language file is a known language with known keys and intact placeholders', async () => {
    const english = flatten((await import('../translations/en.js')).default);
    const { LANGUAGES } = await import('../translations/languages.js');
    const codes = LANGUAGES.map(([code]) => code);
    const dir = join(repo, 'lang');
    for (const name of readdirSync(dir)) {
        if (!name.endsWith('.json') || name === 'manifest.json') continue;
        assert.ok(codes.includes(name.slice(0, -5)), `${name} is not a supported language`);
        const { unknown, bad } = compare(english, flatten(JSON.parse(readFileSync(join(dir, name), 'utf8'))));
        assert.deepEqual(unknown, [], `${name}: unknown keys`);
        assert.deepEqual(bad, [], `${name}: damaged strings`);
    }
});

test('lang/src text files parse, round-trip and match the JSON files', async () => {
    const { formatSource, nest, parseSource, run: runSrc } = await import('../../scripts/lang-src.mjs');
    const sample = { 'a.b': 'x|y', 'c': 'z' };
    assert.deepEqual(parseSource(formatSource({ 'a.b': '', c: '' }, sample)).flat, sample);
    assert.deepEqual(nest({ 'a.b': '1', 'a.c': '2' }), { a: { b: '1', c: '2' } });
    const results = await runSrc({ mode: 'check' });
    assert.ok(results.length >= 47);
    for (const r of results) {
        assert.deepEqual(r.errors, [], r.code);
        assert.ok(r.same, `${r.code}: lang/src/${r.code}.txt and lang/${r.code}.json differ`);
    }
});

test('every language file stays small enough to cache three at a time on a TV', () => {
    for (const name of readdirSync(join(repo, 'lang')).filter((n) => /^[a-z]+\.json$/.test(n) && n !== 'manifest.json')) {
        const bytes = readFileSync(join(repo, 'lang', name)).length;
        assert.ok(bytes < 60 * 1024, `${name} is ${bytes} bytes`);
    }
});
