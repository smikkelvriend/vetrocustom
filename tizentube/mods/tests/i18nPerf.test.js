import assert from 'node:assert/strict';
import { test } from 'node:test';
import english from '../translations/en.js';
import { t, setDictionary } from '../translations/t.js';
import { loadLanguage } from '../translations/i18n.js';

function memoryStorage() {
    const data = {};
    return {
        get length() {
            return Object.keys(data).length;
        },
        key: (i) => Object.keys(data)[i] ?? null,
        getItem: (k) => (k in data ? data[k] : null),
        setItem(k, v) {
            data[k] = String(v);
        },
        removeItem(k) {
            delete data[k];
        },
    };
}

// Budgets are loose on purpose (a slow CI box is not a TV); they catch an accidental O(n^2) or a network wait at startup.
const mapDeep = (node, fn) =>
    typeof node === 'string' ? fn(node) : Object.fromEntries(Object.entries(node).map(([k, v]) => [k, mapDeep(v, fn)]));

test('starting with a saved language is synchronous-fast and never waits for the network', async () => {
    const storage = memoryStorage();
    const dict = mapDeep(Object.fromEntries(Object.entries(english).filter(([k]) => !k.startsWith('__'))), (s) => s.replace(/[a-z]/g, 'x'));
    let fetched = 0;
    const first = await loadLanguage('fr', {
        storage,
        fetchFn: async () => {
            fetched++;
            return { ok: true, status: 200, json: async () => dict };
        },
    });
    assert.ok(first.ok);
    const before = fetched;
    const start = process.hrtime.bigint();
    const second = await loadLanguage('fr', {
        storage,
        fetchFn: async () => {
            fetched++;
            throw new Error('must not be called');
        },
    });
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    assert.equal(second.source, 'cache');
    assert.equal(fetched, before, 'a fresh cache needs no request');
    assert.ok(ms < 100, `cache start took ${ms.toFixed(1)} ms`);
    setDictionary(null);
});

test('looking strings up stays cheap', () => {
    setDictionary({ common: { back: 'Retour' } }, 'fr');
    const start = process.hrtime.bigint();
    for (let i = 0; i < 20000; i++) {
        t('common.back');
        t('toasts.channelBlocked', { name: 'x' });
    }
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    setDictionary(null);
    assert.ok(ms < 1000, `40000 lookups took ${ms.toFixed(0)} ms`);
});
