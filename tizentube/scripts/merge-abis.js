// Put the native libraries of two single-ABI Cobalt APKs into one APK so a
// single install runs on 32-bit and 64-bit TVs. Android picks the matching
// lib/<abi> folder at install time. Everything outside lib/ must already match.
const fs = require('fs');
const crypto = require('crypto');
const { readZip, writeZip, stored } = require('./lib/zip.js');

const isNative = (entry) => entry.name.toString().startsWith('lib/');
const digest = (entry) => crypto.createHash('sha256').update(stored(entry)).digest('hex');

// The two upstream builds differ only in dex bookkeeping (two swapped bytes
// and the checksum), so classes2.dex is allowed to differ. Anything else must match.
const MAY_DIFFER = new Set(['classes2.dex']);

function merge(primaryPath, secondaryPath, outputPath) {
    const primary = readZip(fs.readFileSync(primaryPath));
    const secondary = readZip(fs.readFileSync(secondaryPath));

    const shared = new Map(primary.filter((e) => !isNative(e)).map((e) => [e.name.toString(), e]));
    for (const entry of secondary.filter((e) => !isNative(e))) {
        const name = entry.name.toString();
        const twin = shared.get(name);
        if (!twin) throw new Error(`${name} only exists in ${secondaryPath}`);
        if (!MAY_DIFFER.has(name) && digest(twin) !== digest(entry)) {
            throw new Error(`${name} differs between the two APKs, so they cannot share one package`);
        }
        shared.delete(name);
    }
    if (shared.size) throw new Error(`${[...shared.keys()][0]} only exists in ${primaryPath}`);

    const present = new Set(primary.filter(isNative).map((e) => e.name.toString()));
    const added = secondary.filter((e) => isNative(e) && !present.has(e.name.toString()));
    if (!added.length) throw new Error('The second APK adds no native libraries');

    fs.writeFileSync(outputPath, writeZip([...primary, ...added]));
    console.log(`${outputPath}: ${added.length} native file(s) added`);
}

const [primary, secondary, output] = process.argv.slice(2);
if (!primary || !secondary || !output) {
    console.error('Usage: node scripts/merge-abis.js <primary.apk> <secondary.apk> <output.apk>');
    process.exit(1);
}
merge(primary, secondary, output);
