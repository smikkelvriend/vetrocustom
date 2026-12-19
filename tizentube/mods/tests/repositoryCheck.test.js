import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

// Runs the real version check for builds without an installer, with fake UI, config and network.
async function run({ running = '2.3.0', remote = '2.4.0', skipped = '', manual = false, fail = false, installer = false } = {}) {
    const calls = { modals: [], toasts: [], writes: {}, timers: [] };
    const context = vm.createContext({
        window: installer ? { h5vcc: { tizentube: {} } } : {},
        console: { info() {}, warn() {}, error() {} },
        setTimeout: (fn, ms) => calls.timers.push([fn, ms]),
        fetch: async () => {
            if (fail) throw new Error('offline');
            return { ok: true, json: async () => ({ version: remote }) };
        },
    });
    const mod = (names, setup) =>
        new vm.SyntheticModule(
            names,
            function () {
                setup(this.setExport.bind(this));
            },
            { context }
        );
    const modules = {
        '../config.js': mod(['configRead', 'configWrite'], (set) => {
            set('configRead', (key) => ({ skipUpdateVersion: skipped, enableVersionCheck: true, lastVersionCheck: 0 })[key]);
            set('configWrite', (key, value) => {
                calls.writes[key] = value;
            });
        }),
        '../ui/ytUI.js': mod(['showModal', 'showToast', 'overlayPanelItemListRenderer', 'overlayMessageRenderer'], (set) => {
            set('showModal', (...args) => calls.modals.push(args));
            set('showToast', (...args) => calls.toasts.push(args));
            set('overlayPanelItemListRenderer', (value) => value);
            set('overlayMessageRenderer', (value) => value);
        }),
        '../translations/t.js': mod(['t'], (set) => set('t', (key, values) => key + (values ? JSON.stringify(values) : ''))),
        '../translations/i18n.js': mod(['APP_VERSION'], (set) => set('APP_VERSION', running)),
    };
    const source = async (name) => new vm.SourceTextModule(await readFile(new URL(name, import.meta.url), 'utf8'), { context });
    modules['../utils/updateRelease.js'] = await source('../utils/updateRelease.js');
    modules['../utils/updatePolicy.js'] = await source('../utils/updatePolicy.js');
    modules['../utils/staleBuild.js'] = await source('../utils/staleBuild.js');
    await modules['../utils/staleBuild.js'].link((spec) => modules[spec === './updateRelease.js' ? '../utils/updateRelease.js' : spec]);
    const feature = await source('../features/staleBuildNotice.js');
    await feature.link((spec) => {
        if (!modules[spec]) throw new Error('Unexpected import: ' + spec);
        return modules[spec];
    });
    await feature.evaluate();
    await feature.namespace.checkRepositoryVersion(manual);
    return { calls, feature };
}

test('an automatic check shows one toast when the repository is ahead, and a skipped version stays quiet', async () => {
    let { calls } = await run();
    assert.equal(calls.modals.length, 0);
    assert.match(calls.toasts[0][1], /toasts\.staleBuild.*"latest":"2\.4\.0"/);
    assert.ok(calls.writes.lastVersionCheck > 0, 'the time of the check is saved');
    ({ calls } = await run({ skipped: '2.4.0' }));
    assert.equal(calls.toasts.length, 0);
    ({ calls } = await run({ skipped: '2.3.5' }));
    assert.equal(calls.toasts.length, 1, 'a newer version than the skipped one is announced');
});

test('an automatic check is silent when up to date or offline', async () => {
    for (const options of [{ remote: '2.3.0' }, { remote: '2.2.0' }, { fail: true }, { remote: 'garbage' }]) {
        const { calls } = await run(options);
        assert.deepEqual([calls.toasts.length, calls.modals.length], [0, 0], JSON.stringify(options));
    }
});

test('a manual check always answers: steps when behind, "up to date" otherwise, an error when offline', async () => {
    let { calls } = await run({ manual: true, skipped: '2.4.0' });
    assert.equal(calls.toasts.length, 0);
    assert.equal(calls.modals.length, 1, 'the skip is ignored');
    assert.deepEqual(JSON.parse(JSON.stringify(calls.modals[0][1])), [
        'settings.options.updater.howTo.restart',
        'settings.options.updater.howTo.pin{"version":"2.4.0"}',
    ]);
    ({ calls } = await run({ manual: true, remote: '2.3.0' }));
    assert.match(calls.toasts[0][0], /upToDate\.title/);
    ({ calls } = await run({ manual: true, fail: true }));
    assert.match(calls.toasts[0][0], /checkFailed\.title/);
});

test('the startup check is scheduled, and does nothing on a build that has its own installer', async () => {
    const { calls } = await run();
    assert.equal(calls.timers.length, 1);
    assert.equal(calls.timers[0][1], 9000);
    const withInstaller = await run({ installer: true });
    withInstaller.calls.timers[0][0]();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(Object.keys(withInstaller.calls.writes).length, 1, 'only the direct call wrote the time; the timer did nothing');
});
