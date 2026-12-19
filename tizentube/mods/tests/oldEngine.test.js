import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const bundle = new vm.Script(readFileSync(
    process.env.TIZENTUBE_TEST_BUNDLE || new URL('../../dist/userScript.js', import.meta.url),
    'utf8'
));

// Tizen 3 TVs run Chrome 47. It parses ES2015 but lacks later runtime APIs, which the older guard
// (syntax only) cannot see. Remove them from a fresh realm the way an old engine lacks them.
const REMOVE_FROM_OLD_ENGINE = `
    delete Object.values; delete Object.entries; delete Object.getOwnPropertyDescriptors;
    delete String.prototype.padStart; delete String.prototype.padEnd;
    delete String.prototype.trimStart; delete String.prototype.trimEnd;
    delete Array.prototype.flat; delete Array.prototype.flatMap;
    delete Object.fromEntries; delete Promise.prototype.finally;
`;

function element() {
    return { addEventListener() {}, style: {}, children: [], classList: { contains: () => false }, appendChild() {}, setAttribute() {} };
}

test('the bundle loads on an engine without Object.values, padStart and other post-ES2015 APIs', () => {
    const errors = [];
    const context = vm.createContext({
        DOMException, // browsers have it; core-js's DOMException polyfill builds on the native one
        addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
        atob, btoa,
        document: { ...element(), readyState: 'complete', documentElement: element(), head: element(), body: element(), createElement: element, createTextNode: () => ({}), querySelector: () => null, getElementById: () => null },
        navigator: { language: 'en-US', userAgent: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 3.0) Chrome/47.0.2526.0' },
        localStorage: { 'ytaf-configuration': '{}' },
        location: { hostname: 'www.youtube.com', search: '', hash: '', pathname: '/tv' },
        console: { log() {}, info() {}, warn() {}, error(...args) { errors.push(args); } },
        setTimeout() {}, setInterval() {}, clearTimeout() {}, clearInterval() {},
        fetch: () => new Promise(() => {}),
        MutationObserver: class { observe() {} },
        Element: class {},
        CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
        CSS: { registerProperty() {} },
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
    });
    vm.runInContext('window = self = globalThis;', context);
    vm.runInContext(REMOVE_FROM_OLD_ENGINE, context);
    assert.equal(vm.runInContext('typeof Object.values + typeof "x".padStart', context), 'undefinedundefined', 'the old engine really lacks them');

    assert.doesNotThrow(() => bundle.runInContext(context), 'the bundle must start on an old engine');
    assert.equal(vm.runInContext('typeof Object.values + typeof Object.entries + typeof "x".padStart', context), 'functionfunctionfunction', 'the bundle supplies what the engine lacks');
    assert.equal(vm.runInContext('"7".padStart(3, "0")', context), '007');
    assert.deepEqual(errors, []);
});
