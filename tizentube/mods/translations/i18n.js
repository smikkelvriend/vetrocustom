import strings from './en.js';
import { setDictionary, getLanguage } from './t.js';
import { isSupported, matchLocale } from './languages.js';

// Translated dictionaries are published as lang/<code>.json (written by hand, checked by scripts/lang.mjs), downloaded once per language and
// kept in localStorage. A cached entry is only trusted while BOTH the app version and the hash of the English text match
// the ones it was saved with. A new release, or any change to en.js, makes it stale, and it is fetched again.
// Nothing here blocks startup: a cache hit is one synchronous JSON.parse, a miss shows English until the download lands.

export const APP_VERSION = typeof __TUBE_VERSION__ === 'string' ? __TUBE_VERSION__ : 'dev';
export const CACHE_PREFIX = 'tube-i18n:';
export const SOURCES = [
    // vetrocustom: the dictionaries ship with the app (served by its own service); GitHub is the fallback.
    'http://localhost:8100/tizentube/lang/',
    'https://raw.githubusercontent.com/smikkelvriend/vetrocustom/claude/new-session-9kc512/tizentube/lang/',
];
const MAX_CACHED_LANGUAGES = 3;
const FETCH_TIMEOUT_MS = 8000;

// FNV-1a over the JSON text: tiny, no dependency, stable across engines (Math.imul exists on Chrome 47).
export function hashStrings(value) {
    const text = JSON.stringify(value);
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16);
}

let enHashValue;
export function englishHash() {
    if (enHashValue === undefined) enHashValue = hashStrings(strings);
    return enHashValue;
}

// "Hello {{name}}, {{count}}" -> "count,name": the set of placeholders a translation must keep.
export function placeholders(text) {
    const found = {};
    String(text).replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => {
        found[name] = true;
        return match;
    });
    return Object.keys(found).sort().join(',');
}

// Keeps only strings that exist in English, are non-empty text and kept every placeholder. Anything else falls back
// to English at look-up time. Returns { dict, count, rejected }.
export function sanitize(dict, english) {
    const result = { dict: {}, count: 0, rejected: 0 };
    if (!dict || typeof dict !== 'object') return result;
    (function walk(source, reference, target) {
        for (const key of Object.keys(reference)) {
            if (key.indexOf('__') === 0 || !Object.prototype.hasOwnProperty.call(source, key)) continue;
            const wanted = reference[key];
            const got = source[key];
            if (typeof wanted === 'string') {
                if (typeof got === 'string' && got.trim() && placeholders(got) === placeholders(wanted)) {
                    target[key] = got;
                    result.count++;
                } else {
                    result.rejected++;
                }
            } else if (wanted && typeof wanted === 'object' && got && typeof got === 'object') {
                const child = {};
                walk(got, wanted, child);
                if (Object.keys(child).length) target[key] = child;
            }
        }
    })(dict, english || strings, result.dict);
    return result;
}

function defaultStorage() {
    try {
        return window.localStorage;
    } catch (err) {
        return null;
    }
}

function cacheKey(code) {
    return CACHE_PREFIX + code;
}

export function readCache(code, storage) {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return null;
    try {
        const raw = store.getItem(cacheKey(code));
        if (!raw) return null;
        const entry = JSON.parse(raw);
        if (!entry || typeof entry !== 'object' || !entry.d || typeof entry.d !== 'object') return null;
        return entry;
    } catch (err) {
        return null;
    }
}

function cachedCodes(store) {
    const found = [];
    try {
        for (let i = 0; i < store.length; i++) {
            const name = store.key(i);
            if (name && name.indexOf(CACHE_PREFIX) === 0) found.push(name.slice(CACHE_PREFIX.length));
        }
    } catch (err) {
        /* storage unavailable */
    }
    return found;
}

function prune(store, keep) {
    const entries = cachedCodes(store)
        .filter((code) => code !== keep)
        .map((code) => ({ code, at: (readCache(code, store) || {}).at || 0 }))
        .sort((a, b) => b.at - a.at);
    for (const old of entries.slice(MAX_CACHED_LANGUAGES - 1)) {
        try {
            store.removeItem(cacheKey(old.code));
        } catch (err) {
            /* ignore */
        }
    }
}

export function writeCache(code, entry, storage) {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return false;
    const text = JSON.stringify(entry);
    try {
        prune(store, code);
        store.setItem(cacheKey(code), text);
        return true;
    } catch (err) {
        // Storage full: drop every other cached language and try once more.
        try {
            for (const other of cachedCodes(store)) if (other !== code) store.removeItem(cacheKey(other));
            store.setItem(cacheKey(code), text);
            return true;
        } catch (err2) {
            return false;
        }
    }
}

export function clearCache(storage) {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return;
    for (const code of cachedCodes(store)) {
        try {
            store.removeItem(cacheKey(code));
        } catch (err) {
            /* ignore */
        }
    }
}

function isFresh(entry, version, hash) {
    return !!entry && entry.v === version && entry.h === hash;
}

// What the settings screen shows under "Re-cache translations".
export function cacheInfo(code, opts) {
    const o = opts || {};
    const entry = readCache(code, o.storage);
    if (!entry) return null;
    return {
        at: entry.at || 0,
        version: entry.v,
        count: entry.n || 0,
        fresh: isFresh(entry, o.version || APP_VERSION, o.enHash || englishHash()),
    };
}

function withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), ms);
        promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (err) => {
                clearTimeout(timer);
                reject(err);
            }
        );
    });
}

// Tries each source in order; the first that returns usable JSON wins.
export async function fetchDictionary(code, opts) {
    const o = opts || {};
    const fetchFn = o.fetchFn || (typeof fetch === 'function' ? fetch.bind(window) : null);
    if (!fetchFn) throw new Error('fetch unavailable');
    const sources = o.sources || SOURCES;
    let lastError = new Error('no source');
    for (const base of sources) {
        try {
            const response = await withTimeout(fetchFn(base + code + '.json', { cache: 'no-cache' }), o.timeoutMs || FETCH_TIMEOUT_MS);
            if (!response || !response.ok) throw new Error('HTTP ' + (response && response.status));
            const body = await withTimeout(response.json(), o.timeoutMs || FETCH_TIMEOUT_MS);
            const clean = sanitize(body);
            if (!clean.count) throw new Error('empty dictionary');
            // The published file says which English text it was made from; a CDN can serve an older copy than this build expects.
            clean.remoteHash = body && typeof body.__enHash === 'string' ? body.__enHash : '';
            return clean;
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError;
}

// Picks the language to use: the saved choice, or for "auto" the device/YouTube locale.
export function resolveLanguage(setting, locale) {
    if (!setting || setting === 'auto') return matchLocale(locale);
    return isSupported(setting) ? setting : 'en';
}

export function deviceLocale() {
    try {
        return (document.documentElement && document.documentElement.lang) || navigator.language || navigator.userLanguage || 'en';
    } catch (err) {
        return 'en';
    }
}

// Loads `code`. Returns { code, source, ok, count } where source is 'builtin', 'cache', 'network', 'stale' or 'english'.
// `force` skips the cache check (the "Re-cache" button). A failed download keeps whatever was cached.
export async function loadLanguage(code, opts) {
    const o = opts || {};
    const version = o.version || APP_VERSION;
    const hash = o.enHash || englishHash();
    if (code === 'en' || !isSupported(code)) {
        setDictionary(null);
        return { code: 'en', source: 'builtin', ok: true, count: 0 };
    }
    const entry = readCache(code, o.storage);
    if (isFresh(entry, version, hash) && !o.force) {
        setDictionary(entry.d, code);
        return { code, source: 'cache', ok: true, count: entry.n || 0 };
    }
    // Show the old translation right away while the new one downloads; missing keys fall back to English.
    if (entry && !o.force) setDictionary(sanitize(entry.d).dict, code);
    try {
        const clean = await fetchDictionary(code, o);
        setDictionary(clean.dict, code);
        // Saved under the hash it was really built from, so an outdated copy from the CDN is replaced on the next launch.
        const outdated = !!clean.remoteHash && clean.remoteHash !== hash;
        writeCache(
            code,
            { v: version, h: outdated ? clean.remoteHash : hash, at: (o.now || Date.now)(), n: clean.count, d: clean.dict },
            o.storage
        );
        return { code, source: 'network', ok: !outdated, outdated, count: clean.count };
    } catch (err) {
        if (entry) {
            setDictionary(sanitize(entry.d).dict, code);
            return { code, source: 'stale', ok: false, count: entry.n || 0, error: String((err && err.message) || err) };
        }
        setDictionary(null);
        return { code, source: 'english', ok: false, count: 0, error: String((err && err.message) || err) };
    }
}

// Startup entry point: apply the chosen language. A cache hit is applied before this returns (synchronously inside
// the async function's first step), so strings are translated before the first screen is built.
export function initLanguage(setting, opts) {
    const o = opts || {};
    const code = resolveLanguage(setting, o.locale !== undefined ? o.locale : deviceLocale());
    return loadLanguage(code, o);
}

// "Re-cache translations": throw the saved copy away and download it again.
export function recache(setting, opts) {
    const o = Object.assign({}, opts, { force: true });
    const code = resolveLanguage(setting, o.locale !== undefined ? o.locale : deviceLocale());
    return loadLanguage(code, o);
}

export { getLanguage };
