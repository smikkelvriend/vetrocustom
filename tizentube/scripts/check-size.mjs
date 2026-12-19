#!/usr/bin/env node
// Fails when the userscript grows past its budget. TVs have little RAM and parse this file on every start.
// Raise the limits here on purpose, in the same change that adds the weight.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUDGETS = { 'dist/userScript.js': { raw: 320 * 1024, gzip: 110 * 1024 } };

let failed = false;
for (const [file, limit] of Object.entries(BUDGETS)) {
    const data = readFileSync(join(root, file));
    const raw = data.length;
    const gzip = gzipSync(data).length;
    const ok = raw <= limit.raw && gzip <= limit.gzip;
    console.log(
        `${ok ? 'ok  ' : 'FAIL'} ${file}: ${(raw / 1024).toFixed(1)} KB (limit ${limit.raw / 1024}), gzip ${(gzip / 1024).toFixed(1)} KB (limit ${limit.gzip / 1024})`
    );
    if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
