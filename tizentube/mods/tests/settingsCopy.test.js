import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepSettingsCopy } from '../utils/settingsCopy.js';

const settle = () => new Promise((resolve) => setImmediate(resolve));

// One TV: Vetro's copy, the app's own storage, and starts of the app on top of them.
function tv({ vetro = '', settings = 'default' } = {}) {
  const store = {};
  const box = { vetro, settings, away: false, reloads: 0, writes: 0 };
  box.start = async (isNew) => {
    const timers = [];
    let changed;
    keepSettingsCopy({
      isNew,
      storage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
      request: async (code) => {
        if (box.away) throw new Error('away');
        if (code === undefined) return { saved: Boolean(box.vetro), code: box.vetro, by: box.by, at: box.at };
        box.vetro = code;
        box.by = 'tizentube';
        box.writes++;
        return { saved: true };
      },
      current: () => box.settings,
      restore: (code) => { if (code === 'unreadable') return false; box.settings = code; return true; },
      onChange: (fn) => { changed = fn; },
      reload: () => { box.reloads++; },
      later: (fn) => timers.push(fn),
      cancel: (id) => { timers[id - 1] = null; },
    });
    await settle();
    return {
      async set(value, byOwner) { box.settings = value; changed(byOwner); await settle(); },
      async wait() { for (let i = 0; i < timers.length; i++) if (timers[i]) { const fn = timers[i]; timers[i] = null; fn(); await settle(); } },
    };
  };
  return box;
}

test('the settings go to Vetro once per change, and come back after a new installation', async () => {
  const box = tv();
  let app = await box.start(true);
  await app.set('mine');
  await app.set('mine too');
  await app.wait();
  assert.deepEqual([box.vetro, box.writes, box.reloads], ['mine too', 1, 0]);
  app = await box.start(false);
  await app.wait();
  assert.equal(box.writes, 1, 'nothing changed, nothing sent');

  box.settings = 'default';
  app = await box.start(true);
  assert.deepEqual([box.settings, box.reloads], ['mine too', 1]);
  app = await box.start(false);
  await app.wait();
  assert.deepEqual([box.reloads, box.writes], [1, 1]);
});

test('a new installation that starts before Vetro does not replace the copy', async () => {
  const box = tv({ vetro: 'mine' });
  box.away = true;
  let app = await box.start(true);
  await app.set('filled in', false);
  await app.wait();
  box.away = false;
  app = await box.start(false);
  assert.deepEqual([box.settings, box.vetro, box.reloads], ['mine', 'mine', 1]);

  const again = tv({ vetro: 'mine' });
  again.away = true;
  app = await again.start(true);
  again.away = false;
  await app.wait();
  assert.equal(again.settings, 'mine', 'also when Vetro comes up during the same start');
});

test('someone who already chose settings keeps them, and an unreadable copy is replaced', async () => {
  const box = tv({ vetro: 'old' });
  box.away = true;
  let app = await box.start(true);
  await app.set('new choice');
  box.away = false;
  await app.wait();
  assert.deepEqual([box.settings, box.vetro, box.reloads], ['new choice', 'new choice', 0]);

  const broken = tv({ vetro: 'unreadable' });
  app = await broken.start(true);
  await app.wait();
  assert.deepEqual([broken.vetro, broken.reloads], ['default', 0]);
});

test('a settings file loaded in the dashboard is taken over once', async () => {
  const box = tv({ vetro: 'from the file', settings: 'mine' });
  Object.assign(box, { by: 'dashboard', at: 5 });
  let app = await box.start(false);
  assert.deepEqual([box.settings, box.reloads], ['from the file', 1]);
  app = await box.start(false);
  await app.set('changed later');
  await app.wait();
  app = await box.start(false);
  await app.wait();
  assert.deepEqual([box.settings, box.vetro, box.reloads], ['changed later', 'changed later', 1]);
});
