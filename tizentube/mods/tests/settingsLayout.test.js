import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import en from '../translations/en.js';
import { MENUS, buildMenus, chosenRow, keyOf, layoutKeys, tag } from '../ui/settingsLayout.js';
import { SETTINGS_ORDER } from '../ui/settingsOrder.js';

const source = readFileSync(new URL('../ui/settings.js', import.meta.url), 'utf8');

// The settings that are built inside the four pooled menus, found by their key the same way keyOf() finds them.
function pooledKeys() {
    const start = source.indexOf("id: 'misc'");
    const end = source.indexOf('window.h5vcc && window.h5vcc.tizentube ?', start);
    const body = source.slice(start, end);
    const keys = new Set();
    for (const match of body.matchAll(/^ {20}value: '([A-Za-z]+)'/gm)) keys.add(match[1]);
    for (const match of body.matchAll(/^ {20}menuId: '([a-z-]+)'/gm)) keys.add(match[1]);
    for (const match of body.matchAll(/^ {20}id: '([A-Za-z]+)'/gm)) keys.add(match[1]);
    for (const match of body.matchAll(/^\s+'(backup|pinSet|pinRemove)',$/gm)) keys.add(match[1]);
    for (const match of body.matchAll(/blockedList\('[A-Za-z]+', '([a-z-]+)'/g)) keys.add(match[1]);
    return keys;
}

test('every setting in the old catch-all menus has a place in the layout, and no setting is listed twice', () => {
    const placed = layoutKeys();
    assert.equal(new Set(placed).size, placed.length, 'a key is listed in two menus');
    const missing = [...pooledKeys()].filter((key) => !placed.includes(key));
    assert.deepEqual(missing, [], 'settings no menu lists');
    // 60 since the end-time and like/dislike settings were removed on purpose.
    assert.ok(pooledKeys().size >= 60, 'the scan found the settings');
});

test('every layout key exists in settings.js', () => {
    const known = pooledKeys();
    const typos = layoutKeys().filter((key) => !known.has(key));
    assert.deepEqual(typos, []);
});

test('every group has a title and subtitle and a place in the top-level order', () => {
    for (const menu of MENUS) {
        assert.ok(en.settings.groups[menu.id].title, `${menu.id} title`);
        assert.ok(en.settings.groups[menu.id].subtitle, `${menu.id} subtitle`);
        assert.ok(SETTINGS_ORDER.includes(menu.id), `${menu.id} in SETTINGS_ORDER`);
        assert.ok(menu.icon && menu.items.length, `${menu.id} has an icon and items`);
    }
});

test('buildMenus keeps the listed order, drops empty menus and never loses an unlisted or unkeyed setting', () => {
    const menus = [
        { id: 'a', icon: 'X', items: ['two', 'one'] },
        { id: 'b', icon: 'Y', items: ['nothing-here'] },
        { id: 'c', icon: 'Z', items: ['btn'] },
    ];
    const pool = [
        { value: 'one' },
        { value: null, menuId: 'two' },
        tag('btn', { n: 1 }),
        { value: 'stray' },
        { value: null, name: 'unkeyed' },
        null,
    ];
    const { menus: built, unplaced } = buildMenus(pool, (id) => ({ name: id, subtitle: id }), menus);
    assert.deepEqual(
        built.map((m) => m.id),
        ['a', 'c']
    );
    assert.deepEqual(built[0].options.map(keyOf), ['two', 'one']);
    assert.deepEqual(unplaced, ['stray']);
    assert.deepEqual(
        built[1].options.map((o) => o.name || o.value || o.n),
        [1, 'stray', 'unkeyed']
    );
    assert.ok(!Object.keys(pool[2]).includes('id'), 'the tag stays out of the JSON');
    assert.equal(JSON.stringify(pool[2]), '{"n":1}');
});

test('a menu with one choice opens on the choice in use', () => {
    const read = (key) => ({ seconds: 5, on: true })[key];
    assert.equal(chosenRow([{ key: 'seconds', value: 0 }, null, { key: 'seconds', value: 5 }], read), 1, 'rows that are not shown do not count');
    assert.equal(chosenRow([{ key: 'seconds', value: 1 }], read), 0, 'a value that is not listed');
    assert.equal(chosenRow([{ value: 'on' }, { value: 'on' }], read), 0, 'switches');
    assert.equal(chosenRow({ title: 'x' }, read), 0);
});
