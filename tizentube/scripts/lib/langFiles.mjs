// Helpers for the hand-written language files in lang/. No translation happens here: people write lang/<code>.json,
// and scripts/lang.mjs checks the files against English and stamps them.

export function flatten(tree, prefix = '', out = {}) {
    for (const key of Object.keys(tree)) {
        if (key.indexOf('__') === 0) continue; // meta keys such as __enHash
        const value = tree[key];
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'string') out[path] = value;
        else if (value && typeof value === 'object') flatten(value, path, out);
    }
    return out;
}

const PLACEHOLDER = /\{\{\s*\w+\s*\}\}/g;

export function placeholderSet(text) {
    return (String(text).match(PLACEHOLDER) || [])
        .map((p) => p.replace(/\s+/g, ''))
        .sort()
        .join('|');
}

// A translation is usable when it is text and keeps exactly the placeholders English has.
export function acceptable(english, translated) {
    return typeof translated === 'string' && translated.trim() !== '' && placeholderSet(english) === placeholderSet(translated);
}

// Compares one language file with English. Returns { unknown, bad, missing } lists of dotted keys.
export function compare(flatEnglish, flatLanguage) {
    const unknown = [];
    const bad = [];
    for (const key of Object.keys(flatLanguage)) {
        if (!(key in flatEnglish)) unknown.push(key);
        else if (!acceptable(flatEnglish[key], flatLanguage[key])) bad.push(key);
    }
    const missing = Object.keys(flatEnglish).filter((key) => !(key in flatLanguage));
    return { unknown, bad, missing };
}
