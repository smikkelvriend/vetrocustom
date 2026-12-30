// The date on Home is written out by Arn0 itself; it must read as the browser's own formatter writes it.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const appearance = { locale: 'nl-NL', clock: '24h' };
const context = vm.createContext({ window: {}, Prefs: { get: () => ({ appearance }) } });
vm.runInContext(readFileSync(new URL('../src/js/appearance.js', import.meta.url), 'utf8'), context);
const { Appearance } = context.window;

for (const { key } of Appearance.LOCALES) {
    appearance.locale = key;
    for (let day = 0; day < 366; day++) {
        const d = new Date(2028, 0, 1 + day, 12);
        const text = d.toLocaleDateString(key, { weekday: 'long', day: 'numeric', month: 'long' });
        // Some versions of the formatter put a comma after the English day.
        const expected = (text.charAt(0).toUpperCase() + text.slice(1)).replace(/^(\w+day),/, '$1');
        assert.strictEqual(Appearance.date(d), expected);
    }
}
appearance.locale = 'xx';
assert.strictEqual(Appearance.date(new Date(2026, 11, 30)), 'Wednesday 30 December');
console.log('PASS date: four languages, every day of a leap year');
