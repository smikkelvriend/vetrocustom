import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const docs = [
    ...['README.md', 'MIGRATION.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CHANGELOG.md', 'GRATITUDE.md', 'NOTICE'].filter((f) =>
        existsSync(join(root, f))
    ),
    ...readdirSync(join(root, 'docs'))
        .filter((f) => f.endsWith('.md'))
        .map((f) => `docs/${f}`),
];

const slug = (heading) =>
    heading
        .toLowerCase()
        .replace(/[^a-z0-9 -]/g, '')
        .trim()
        .replace(/ /g, '-');

function anchors(file) {
    return new Set([...readFileSync(file, 'utf8').matchAll(/^#{1,6} (.+)$/gm)].map((m) => slug(m[1])));
}

test('every relative link and heading anchor in the documentation points at something that exists', () => {
    const broken = [];
    for (const doc of docs) {
        const text = readFileSync(join(root, doc), 'utf8').replace(/```[\s\S]*?```/g, '');
        for (const match of text.matchAll(/\]\((?!https?:|mailto:)([^)\s]*)\)/g)) {
            const [path, anchor] = match[1].split('#');
            const target = path ? resolve(join(root, dirname(doc)), path) : join(root, doc);
            if (!existsSync(target)) broken.push(`${doc}: ${match[1]}`);
            else if (anchor && target.endsWith('.md') && !anchors(target).has(anchor)) broken.push(`${doc}: ${match[1]} (no such heading)`);
        }
    }
    assert.deepEqual(broken, []);
});

test('the documentation does not describe the old menu names or removed files', () => {
    const stale = ['Miscellaneous Settings', 'User Interface Settings', 'MAINTAINING.md', 'Video Player Settings', 'versionDrift', 'argos'];
    const found = [];
    for (const doc of docs.filter((d) => d !== 'CHANGELOG.md' && d !== 'MIGRATION.md')) {
        const text = readFileSync(join(root, doc), 'utf8');
        for (const word of stale) if (text.toLowerCase().includes(word.toLowerCase())) found.push(`${doc}: ${word}`);
    }
    assert.deepEqual(found, []);
});
