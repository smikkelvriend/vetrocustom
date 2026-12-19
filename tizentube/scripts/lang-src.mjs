#!/usr/bin/env node
// Keeps the plain-text sources in lang/src/ and the JSON files in lang/ in step.
//
//   node scripts/lang-src.mjs          build lang/<code>.json from lang/src/<code>.txt
//   node scripts/lang-src.mjs --export write lang/src/<code>.txt from lang/<code>.json (once, or after editing JSON)
//   node scripts/lang-src.mjs --check  fail if a .txt and its .json disagree (what CI and the tests run)
//
// A source line is `key|translated text`, in the order of en.js. Keys never change meaning, so editing one line is
// enough; unlike a numbered list it survives new strings being added to English. Run `node scripts/lang.mjs` afterwards
// to stamp the JSON with the English hash.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acceptable, flatten } from './lib/langFiles.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function nest(flat) {
    const tree = {};
    for (const [path, value] of Object.entries(flat)) {
        const parts = path.split('.');
        let node = tree;
        for (const part of parts.slice(0, -1)) node = node[part] = node[part] || {};
        node[parts[parts.length - 1]] = value;
    }
    return tree;
}

export function parseSource(text) {
    const flat = {};
    const errors = [];
    text.split('\n').forEach((line, i) => {
        if (!line.trim() || line.charAt(0) === '#') return;
        const cut = line.indexOf('|');
        if (cut < 1) return errors.push(`line ${i + 1}: no "key|text"`);
        flat[line.slice(0, cut)] = line.slice(cut + 1);
    });
    return { flat, errors };
}

export function formatSource(flatEnglish, flatLanguage) {
    return Object.keys(flatEnglish)
        .filter((key) => key.indexOf('__') !== 0 && typeof flatLanguage[key] === 'string')
        .map((key) => `${key}|${flatLanguage[key]}`)
        .join('\n') + '\n';
}

async function loadEnglish(dir) {
    return flatten((await import(pathToFileURL(join(dir, 'mods/translations/en.js')).href)).default);
}

export async function run({ dir = root, mode = 'build' } = {}) {
    const english = await loadEnglish(dir);
    const srcDir = join(dir, 'lang/src');
    const out = [];
    if (mode === 'export') {
        mkdirSync(srcDir, { recursive: true });
        for (const name of readdirSync(join(dir, 'lang')).filter((n) => /^[a-z]+\.json$/.test(n) && n !== 'manifest.json')) {
            const tree = JSON.parse(readFileSync(join(dir, 'lang', name), 'utf8'));
            writeFileSync(join(srcDir, name.replace('.json', '.txt')), formatSource(english, flatten(tree)));
            out.push({ code: name.slice(0, -5), ok: true });
        }
        return out;
    }
    for (const name of readdirSync(srcDir).filter((n) => n.endsWith('.txt'))) {
        const code = name.slice(0, -4);
        const { flat, errors } = parseSource(readFileSync(join(srcDir, name), 'utf8'));
        for (const key of Object.keys(flat)) {
            if (!(key in english)) errors.push(`unknown key ${key}`);
            else if (!acceptable(english[key], flat[key])) errors.push(`${key}: placeholders differ from English`);
        }
        const ordered = {};
        for (const key of Object.keys(english)) if (key in flat) ordered[key] = flat[key];
        const jsonPath = join(dir, 'lang', `${code}.json`);
        const current = existsSync(jsonPath) ? flatten(JSON.parse(readFileSync(jsonPath, 'utf8'))) : {};
        const same = Object.keys(ordered).length === Object.keys(current).filter((k) => k.indexOf('__') !== 0).length &&
            Object.keys(ordered).every((key) => current[key] === ordered[key]);
        if (mode === 'build' && !errors.length) {
            const meta = current.__enHash ? { __enHash: current.__enHash } : {};
            writeFileSync(jsonPath, JSON.stringify(Object.assign(meta, nest(ordered)), null, 2) + '\n');
        }
        out.push({ code, strings: Object.keys(ordered).length, errors, same });
    }
    return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const mode = process.argv.includes('--export') ? 'export' : process.argv.includes('--check') ? 'check' : 'build';
    run({ mode }).then((results) => {
        let failed = false;
        for (const r of results) {
            if (r.errors && r.errors.length) failed = true;
            if (mode === 'check' && r.same === false) {
                failed = true;
                console.log(`${r.code}: lang/src/${r.code}.txt and lang/${r.code}.json differ (run node scripts/lang-src.mjs)`);
            }
            if (r.errors && r.errors.length) console.log(`${r.code}: ${r.errors.join('; ')}`);
        }
        console.log(`${results.length} languages ${mode === 'check' ? 'checked' : mode === 'export' ? 'exported' : 'built'}`);
        if (failed) process.exitCode = 1;
    });
}
