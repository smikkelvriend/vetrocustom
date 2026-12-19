#!/usr/bin/env node
// Checks the hand-written language files in lang/ against English and stamps them.
//
//   node scripts/lang.mjs          check every file, write __enHash and lang/manifest.json, exit 1 on a real problem
//   node scripts/lang.mjs --check  only check, change nothing (what CI runs)
//
// Unknown keys and strings that lose a {{placeholder}} are errors. Missing keys are only reported: the app shows English
// for them, so a language can be added in parts.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compare, flatten } from './lib/langFiles.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function run({ dir = root, checkOnly = false } = {}) {
    const load = async (path) => import(pathToFileURL(join(dir, path)).href + `?run=${Date.now()}-${Math.random()}`);
    const english = (await load('mods/translations/en.js')).default;
    const { LANGUAGES } = await load('mods/translations/languages.js');
    const { hashStrings } = await load('mods/translations/i18n.js');
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const flatEnglish = flatten(english);
    const enHash = hashStrings(english);
    const known = LANGUAGES.map(([code]) => code);
    const report = [];
    for (const code of known) {
        const file = join(dir, `lang/${code}.json`);
        if (!existsSync(file)) {
            report.push({ code, missingFile: true });
            continue;
        }
        const tree = JSON.parse(readFileSync(file, 'utf8'));
        const result = compare(flatEnglish, flatten(tree));
        report.push({ code, strings: Object.keys(flatten(tree)).length, ...result });
        if (!checkOnly) writeFileSync(file, JSON.stringify(Object.assign({ __enHash: enHash }, withoutMeta(tree)), null, 2) + '\n');
    }
    const stray = existsSync(join(dir, 'lang'))
        ? readdirSync(join(dir, 'lang')).filter((n) => n.endsWith('.json') && n !== 'manifest.json' && !known.includes(n.slice(0, -5)))
        : [];
    if (!checkOnly) {
        const languages = report.filter((r) => !r.missingFile).map((r) => ({ code: r.code, strings: r.strings }));
        writeFileSync(join(dir, 'lang/manifest.json'), JSON.stringify({ version: pkg.version, enHash, languages }, null, 2) + '\n');
    }
    return { report, stray, total: Object.keys(flatEnglish).length };
}

function withoutMeta(tree) {
    const copy = Object.assign({}, tree);
    for (const key of Object.keys(copy)) if (key.indexOf('__') === 0) delete copy[key];
    return copy;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const checkOnly = process.argv.includes('--check');
    run({ checkOnly }).then(({ report, stray, total }) => {
        let failed = stray.length > 0;
        for (const name of stray) console.log(`${name}: not a language in languages.js`);
        for (const r of report) {
            if (r.missingFile) {
                console.log(`${r.code}: no file`);
                continue;
            }
            const problems = r.unknown.length + r.bad.length;
            if (problems) failed = true;
            console.log(
                `${r.code}: ${r.strings}/${total} strings` +
                    (r.missing.length ? `, ${r.missing.length} missing` : '') +
                    (r.unknown.length ? `, UNKNOWN ${r.unknown.join(' ')}` : '') +
                    (r.bad.length ? `, BAD ${r.bad.join(' ')}` : '')
            );
        }
        if (failed) process.exitCode = 1;
    });
}
