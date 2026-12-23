import assert from 'node:assert/strict';
import { test } from 'node:test';

async function load(stored = {}) {
    globalThis.window = { localStorage: { 'ytaf-configuration': JSON.stringify(stored) } };
    const realConsole = globalThis.console;
    globalThis.console = Object.assign(Object.create(realConsole), { log() {}, info() {}, warn() {}, error() {} });
    const config = await import('../config.js');
    const pin = await import('../utils/pin.js');
    const backup = await import('../utils/settingsBackup.js');
    return { config, pin, backup, restore: () => { globalThis.console = realConsole; delete globalThis.window; } };
}

test('PIN: set, check, change and clear', async () => {
    const { pin, config, restore } = await load();
    try {
        config.configWrite('pinHash', '');
        assert.equal(pin.hasPin(), false);
        assert.equal(pin.checkPin('1234'), false, 'nothing to match when no PIN is set');
        assert.equal(pin.setPin('1234'), true);
        assert.equal(pin.hasPin(), true);
        assert.equal(pin.checkPin('1234'), true);
        assert.equal(pin.checkPin('1235'), false);
        assert.equal(pin.setPin('0000'), true);
        assert.equal(pin.checkPin('1234'), false);
        assert.equal(pin.checkPin('0000'), true);
        pin.clearPin();
        assert.equal(pin.hasPin(), false);
        assert.equal(pin.checkPin('0000'), false);
    } finally { restore(); }
});

test('PIN: only exactly four digits are accepted, and nothing is stored in clear text', async () => {
    const { pin, config, restore } = await load();
    try {
        config.configWrite('pinHash', '');
        for (const bad of ['123', '12345', 'abcd', '12 4', '', null, undefined, 1234, '١٢٣٤']) {
            assert.equal(pin.setPin(bad), false, String(bad));
            assert.equal(pin.hasPin(), false);
            assert.equal(pin.checkPin(bad), false);
        }
        pin.setPin('4821');
        assert.equal(config.configRead('pinHash').includes('4821'), false);
    } finally { restore(); }
});

test('PIN: the same PIN hashes differently each time (salted)', async () => {
    const { pin, config, restore } = await load();
    try {
        pin.setPin('1234');
        const first = config.configRead('pinHash');
        pin.setPin('1234');
        assert.notEqual(config.configRead('pinHash'), first);
    } finally { restore(); }
});

test('PIN: keys map to digits from the top row, number pad and remote', async () => {
    const { pin, restore } = await load();
    try {
        assert.equal(pin.digitFromKey(48), '0');
        assert.equal(pin.digitFromKey(57), '9');
        assert.equal(pin.digitFromKey(96), '0');
        assert.equal(pin.digitFromKey(105), '9');
        for (const key of [13, 37, 47, 58, 95, 106, 10009, undefined]) assert.equal(pin.digitFromKey(key), null, String(key));
    } finally { restore(); }
});

test('PIN: the hash never travels in a settings backup, and a backup cannot remove or set it', async () => {
    const { pin, config, backup, restore } = await load();
    try {
        pin.setPin('1234');
        const code = backup.exportSettings();
        const exported = JSON.parse(Buffer.from(code.slice(4), 'base64url').toString('utf8'));
        assert.equal('pinHash' in exported, false);

        const before = config.configRead('pinHash');
        const forged = 'tt1.' + Buffer.from(JSON.stringify({ pinHash: '' }), 'utf8').toString('base64url');
        backup.importSettings(forged);
        assert.equal(config.configRead('pinHash'), before);
    } finally { restore(); }
});

test('PIN: can be typed with only the arrows and OK, as most remotes have no number keys', async () => {
    const { pin, config, restore } = await load();
    const listeners = {};
    const node = () => ({ style: {}, children: [], textContent: '', appendChild(c) { this.children.push(c); c.parentNode = this; },
        removeChild(c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; } });
    const body = node();
    try {
        config.configWrite('pinHash', '');
        globalThis.document = { createElement: node, body, addEventListener() {}, getElementsByTagName: () => [], querySelector: () => null };
        globalThis.MutationObserver = class { observe() {} disconnect() {} };
        window.addEventListener = (type, fn) => { listeners[type] = fn; };
        window.removeEventListener = (type) => { delete listeners[type]; };
        // Timers that the imported modules start must not keep the test process alive.
        const realInterval = globalThis.setInterval;
        const realTimeout = globalThis.setTimeout;
        globalThis.setInterval = (...args) => realInterval(...args).unref();
        globalThis.setTimeout = (...args) => realTimeout(...args).unref();
        const { changePin } = await import('../features/pinLock.js');
        const press = (keyCode, repeat = false) => listeners.keydown({ type: 'keydown', keyCode, repeat, preventDefault() {}, stopImmediatePropagation() {} });
        changePin();
        assert.equal(body.children.length, 1);
        for (let round = 0; round < 2; round++) {
            press(13); // 1
            press(13, true); // held: not again
            press(39); press(13); // 2
            press(37); press(37); press(13); // 0
            press(56); // the number key 8 still works
        }
        assert.equal(body.children.length, 0);
        assert.equal(pin.checkPin('1208'), true);
        globalThis.setInterval = realInterval;
        globalThis.setTimeout = realTimeout;
    } finally {
        config.configWrite('pinHash', '');
        delete globalThis.document;
        delete globalThis.MutationObserver;
        restore();
    }
});
