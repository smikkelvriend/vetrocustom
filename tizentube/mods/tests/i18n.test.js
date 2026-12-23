import assert from 'node:assert/strict';
import { test } from 'node:test';
import strings from '../translations/en.js';
import { t, getLanguage, setDictionary } from '../translations/t.js';
import { LANGUAGES, isSupported, matchLocale, nativeName } from '../translations/languages.js';
import {
    CACHE_PREFIX,
    cacheInfo,
    clearCache,
    englishHash,
    fetchDictionary,
    hashStrings,
    loadLanguage,
    placeholders,
    readCache,
    recache,
    resolveLanguage,
    sanitize,
    writeCache,
} from '../translations/i18n.js';

function memoryStorage(initial) {
    const data = Object.assign({}, initial);
    return {
        data,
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

// A French-ish dictionary covering two English keys, one with a placeholder.
const FR = {
    common: { back: 'Retour' },
    toasts: { channelBlocked: '{{name}} bloqué.' },
};

function okFetch(body, log) {
    return async (url) => {
        if (log) log.push(url);
        return { ok: true, status: 200, json: async () => body };
    };
}
const failFetch = async () => {
    throw new Error('offline');
};

test.afterEach(() => setDictionary(null));

test('t() uses the loaded dictionary and falls back to English for anything it lacks', () => {
    setDictionary(FR, 'fr');
    assert.equal(getLanguage(), 'fr');
    assert.equal(t('common.back'), 'Retour');
    assert.equal(t('toasts.channelBlocked', { name: 'Ann' }), 'Ann bloqué.');
    assert.equal(t('welcomeMsg.title'), 'TizenTube', 'missing from the dictionary: English');
    assert.equal(t('no.such.key'), 'no.such.key');
    setDictionary(null);
    assert.equal(getLanguage(), 'en');
    assert.equal(t('common.back'), 'Back');
});

test('plural forms come from the dictionary first, then English', () => {
    const key = 'settings.options.uiSettings.options.hiddenVideos.count';
    setDictionary(
        {
            settings: {
                options: { uiSettings: { options: { hiddenVideos: { count_one: '{{count}} vidéo', count_other: '{{count}} vidéos' } } } },
            },
        },
        'fr'
    );
    assert.equal(t(key, { count: 1 }), '1 vidéo');
    assert.equal(t(key, { count: 4 }), '4 vidéos');
});

test('placeholders() lists the set of {{names}} in a string', () => {
    assert.equal(placeholders('Hi {{name}}, {{ count }} and {{name}}'), 'count,name');
    assert.equal(placeholders('none'), '');
});

test('sanitize() keeps good strings and drops unknown keys, empty text, lost placeholders and meta keys', () => {
    const result = sanitize({
        __enHash: 'x',
        common: { back: 'Retour', extra: 'not in English' },
        toasts: { channelBlocked: 'bloqué sans nom', videoHidden: '   ' },
        welcomeMsg: 'not an object',
    });
    assert.deepEqual(result.dict, { common: { back: 'Retour' } });
    assert.equal(result.count, 1);
    assert.ok(result.rejected >= 2);
    assert.deepEqual(sanitize(null).dict, {});
    assert.deepEqual(sanitize([]).dict, {});
});

test('hash changes when the English text changes and is stable otherwise', () => {
    assert.equal(hashStrings({ a: '1' }), hashStrings({ a: '1' }));
    assert.notEqual(hashStrings({ a: '1' }), hashStrings({ a: '2' }));
    assert.equal(englishHash(), hashStrings(strings));
});

test('first load downloads, applies and caches; second load is a cache hit with no network', async () => {
    const storage = memoryStorage();
    const log = [];
    const first = await loadLanguage('fr', { storage, fetchFn: okFetch(FR, log), version: '2.3.0' });
    assert.deepEqual([first.source, first.ok, first.count], ['network', true, 2]);
    assert.equal(t('common.back'), 'Retour');
    assert.equal(log.length, 1);
    assert.ok(log[0].endsWith('/fr.json'));
    assert.ok(storage.getItem(CACHE_PREFIX + 'fr'));

    setDictionary(null);
    const second = await loadLanguage('fr', { storage, fetchFn: failFetch, version: '2.3.0' });
    assert.equal(second.source, 'cache');
    assert.equal(t('common.back'), 'Retour', 'applied from the cache without any download');
});

test('a cache hit is applied synchronously, before the first await finishes', () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.3.0', h: englishHash(), at: 1, n: 2, d: FR }, storage);
    loadLanguage('fr', { storage, fetchFn: failFetch, version: '2.3.0' });
    assert.equal(t('common.back'), 'Retour');
});

test('a new app version makes the cache stale: the old text shows at once and the new copy is fetched', async () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.3.0', h: englishHash(), at: 1, n: 2, d: FR }, storage);
    const log = [];
    const next = { common: { back: 'Précédent' } };
    const promise = loadLanguage('fr', { storage, fetchFn: okFetch(next, log), version: '2.4.0' });
    assert.equal(t('common.back'), 'Retour', 'stale copy is shown while the new one downloads');
    const result = await promise;
    assert.equal(result.source, 'network');
    assert.equal(log.length, 1);
    assert.equal(t('common.back'), 'Précédent');
    assert.equal(readCache('fr', storage).v, '2.4.0');
});

test('a change to the English text makes the cache stale even when the version is the same', async () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.3.0', h: 'old-hash', at: 1, n: 2, d: FR }, storage);
    const log = [];
    await loadLanguage('fr', { storage, fetchFn: okFetch(FR, log), version: '2.3.0' });
    assert.equal(log.length, 1);
    assert.equal(readCache('fr', storage).h, englishHash());
});

test('a failed download keeps the saved copy in use and reports it', async () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.2.0', h: englishHash(), at: 1, n: 2, d: FR }, storage);
    const result = await loadLanguage('fr', { storage, fetchFn: failFetch, version: '2.3.0' });
    assert.deepEqual([result.source, result.ok], ['stale', false]);
    assert.equal(t('common.back'), 'Retour');
    assert.equal(readCache('fr', storage).v, '2.2.0', 'the old copy is not thrown away');
});

test('a failed download with nothing saved leaves the UI in English', async () => {
    const result = await loadLanguage('fr', { storage: memoryStorage(), fetchFn: failFetch });
    assert.deepEqual([result.source, result.ok], ['english', false]);
    assert.equal(t('common.back'), 'Back');
});

test('recache() ignores a fresh copy and downloads again', async () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.3.0', h: englishHash(), at: 1, n: 2, d: FR }, storage);
    const log = [];
    const result = await recache('fr', {
        storage,
        fetchFn: okFetch({ common: { back: 'Retour 2' } }, log),
        version: '2.3.0',
        locale: 'en',
    });
    assert.equal(result.source, 'network');
    assert.equal(log.length, 1);
    assert.equal(t('common.back'), 'Retour 2');
    assert.equal(readCache('fr', storage).d.common.back, 'Retour 2');
});

test('recache() that fails keeps the old copy and says so', async () => {
    const storage = memoryStorage();
    writeCache('fr', { v: '2.3.0', h: englishHash(), at: 1, n: 2, d: FR }, storage);
    const result = await recache('fr', { storage, fetchFn: failFetch, version: '2.3.0' });
    assert.equal(result.ok, false);
    assert.equal(t('common.back'), 'Retour');
    assert.equal(readCache('fr', storage).d.common.back, 'Retour');
});

test('a copy built from older English text is used but marked stale so it is replaced next launch', async () => {
    const storage = memoryStorage();
    const result = await loadLanguage('fr', { storage, fetchFn: okFetch({ __enHash: 'older', ...FR }), version: '2.3.0' });
    assert.equal(result.outdated, true);
    assert.equal(t('common.back'), 'Retour');
    assert.equal(readCache('fr', storage).h, 'older');
    assert.equal(cacheInfo('fr', { storage, version: '2.3.0' }).fresh, false);
});

test('the second source is tried when the first fails, and unusable bodies are rejected', async () => {
    const urls = [];
    const fetchFn = async (url) => {
        urls.push(url);
        if (url.startsWith('https://one/')) throw new Error('down');
        return { ok: true, json: async () => FR };
    };
    const clean = await fetchDictionary('fr', { fetchFn, sources: ['https://one/', 'https://two/'] });
    assert.equal(clean.count, 2);
    assert.equal(urls.length, 2);
    await assert.rejects(fetchDictionary('fr', { fetchFn: okFetch({ nothing: 'useful' }), sources: ['https://one/'] }));
    await assert.rejects(fetchDictionary('fr', { fetchFn: async () => ({ ok: false, status: 404 }), sources: ['https://one/'] }));
});

test('a download that never answers times out instead of hanging startup', async () => {
    const never = () => new Promise(() => {});
    await assert.rejects(fetchDictionary('fr', { fetchFn: never, sources: ['https://one/'], timeoutMs: 20 }), /timeout/);
});

test('corrupt or foreign cache entries are ignored', async () => {
    const storage = memoryStorage({
        [CACHE_PREFIX + 'fr']: '{not json',
        [CACHE_PREFIX + 'de']: '"string"',
        [CACHE_PREFIX + 'es']: '{"d":5}',
    });
    assert.equal(readCache('fr', storage), null);
    assert.equal(readCache('de', storage), null);
    assert.equal(readCache('es', storage), null);
    const result = await loadLanguage('fr', { storage, fetchFn: okFetch(FR) });
    assert.equal(result.source, 'network');
});

test('English and unknown codes need no download', async () => {
    let called = false;
    const fetchFn = async () => {
        called = true;
        return { ok: true, json: async () => FR };
    };
    assert.equal((await loadLanguage('en', { fetchFn })).source, 'builtin');
    assert.equal((await loadLanguage('xx', { fetchFn })).source, 'builtin');
    assert.equal(called, false);
});

test('only a few languages are kept, oldest first out, and a full storage still saves the current one', () => {
    const storage = memoryStorage();
    ['aa', 'bb', 'cc', 'dd'].forEach((code, i) => writeCache(code, { v: '1', h: 'h', at: i + 1, n: 1, d: { x: 1 } }, storage));
    const kept = Object.keys(storage.data).filter((k) => k.startsWith(CACHE_PREFIX));
    assert.equal(kept.length, 3);
    assert.ok(!(CACHE_PREFIX + 'aa' in storage.data));

    const full = memoryStorage();
    writeCache('fr', { v: '1', h: 'h', at: 1, n: 1, d: { x: 1 } }, full);
    let failures = 1;
    const origSet = full.setItem.bind(full);
    full.setItem = (k, v) => {
        if (failures-- > 0) throw new Error('QuotaExceededError');
        origSet(k, v);
    };
    assert.equal(writeCache('de', { v: '1', h: 'h', at: 2, n: 1, d: { x: 1 } }, full), true);
    assert.ok(CACHE_PREFIX + 'de' in full.data);
    assert.ok(!(CACHE_PREFIX + 'fr' in full.data), 'other languages are dropped to make room');

    clearCache(full);
    assert.equal(Object.keys(full.data).length, 0);
});

test('no storage at all is tolerated', async () => {
    const result = await loadLanguage('fr', { storage: null, fetchFn: okFetch(FR) });
    assert.equal(result.source, 'network');
    assert.equal(t('common.back'), 'Retour');
});

test('automatic follows the device locale; a saved choice wins; junk becomes English', () => {
    assert.equal(resolveLanguage('auto', 'pt-BR'), 'pb');
    assert.equal(resolveLanguage(undefined, 'de-AT'), 'de');
    assert.equal(resolveLanguage('ja', 'en-US'), 'ja');
    assert.equal(resolveLanguage('klingon', 'de'), 'en');
    assert.equal(resolveLanguage('auto', 'xx-YY'), 'en');
});

test('locale matching handles regional, legacy and script variants', () => {
    assert.equal(matchLocale('zh-TW'), 'zt');
    assert.equal(matchLocale('zh-Hant-HK'), 'zt');
    assert.equal(matchLocale('zh-CN'), 'zh');
    assert.equal(matchLocale('no'), 'nb');
    assert.equal(matchLocale('nb-NO'), 'nb');
    assert.equal(matchLocale('iw'), 'he');
    assert.equal(matchLocale('fil-PH'), 'tl');
    assert.equal(matchLocale('es_MX'), 'es');
    assert.equal(matchLocale(''), 'en');
    assert.equal(matchLocale(null), 'en');
});

test('the language list has unique codes and a native name for each', () => {
    const codes = LANGUAGES.map(([code]) => code);
    assert.equal(new Set(codes).size, codes.length);
    for (const [code, name] of LANGUAGES) {
        assert.ok(name && name.length > 0, code);
        assert.equal(isSupported(code), true);
        assert.equal(nativeName(code), name);
    }
    assert.equal(isSupported('constructor'), false);
    assert.equal(nativeName('zz'), 'zz');
});
