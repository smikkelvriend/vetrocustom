import strings from './en.js';

// English is built in and always the fallback. A translated dictionary (same shape as en.js) can be swapped in at run time
// with setDictionary(); any key it lacks falls back to English, so a partial or stale translation never shows a raw key.
// Looks up a dotted key ("settings.options.misc.title") and fills in {{name}} placeholders. With a `count`,
// "<key>_one" or "<key>_other" is preferred when it exists. A missing key returns the key itself, so a typo
// shows up on screen and never throws.
let dictionary = null;
let language = 'en';
const listeners = [];

// Screens that stay up are built once, sometimes before the translation has arrived: they rebuild when it does.
export function onDictionary(listener) {
    listeners.push(listener);
}

function lookup(tree, key) {
    let node = tree;
    for (const part of key.split('.')) {
        if (node === null || typeof node !== 'object' || !Object.prototype.hasOwnProperty.call(node, part)) return undefined;
        node = node[part];
    }
    return typeof node === 'string' ? node : undefined;
}

function find(key) {
    if (dictionary) {
        const own = lookup(dictionary, key);
        if (own !== undefined) return own;
    }
    return lookup(strings, key);
}

export function setDictionary(dict, code) {
    const before = dictionary;
    dictionary = dict && typeof dict === 'object' ? dict : null;
    language = dictionary && code ? code : 'en';
    if (dictionary === before) return;
    listeners.forEach((listener) => {
        try {
            listener();
        } catch (e) {
            console.warn('[i18n] listener', e);
        }
    });
}

export function getLanguage() {
    return language;
}

export function t(key, vars) {
    let text;
    if (vars && typeof vars.count === 'number') text = find(key + (vars.count === 1 ? '_one' : '_other'));
    if (text === undefined) text = find(key);
    if (text === undefined) return key;
    if (!vars) return text;
    return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])));
}
