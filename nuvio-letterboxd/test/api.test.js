import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.js';
import { LetterboxdApi } from '../lib/letterboxd-api.js';

const reply = (status, body) => new Response(JSON.stringify(body), { status });

test('API: ondertekend inloggen, film opzoeken en dagboek opslaan', async () => {
  const store = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'nlb-')));
  const api = new LetterboxdApi({ apiKey: 'KEY', apiSecret: 'SECRET', username: 'u', password: 'p' }, store);
  const seen = [];
  globalThis.fetch = async (url, o) => {
    const u = new URL(url);
    // Handtekening controleren zoals de server dat zou doen.
    const sig = u.searchParams.get('signature');
    const unsigned = url.slice(0, url.lastIndexOf('&signature='));
    const expect = crypto.createHmac('sha256', 'SECRET').update(`${o.method}\0${unsigned}\0${o.body || ''}`).digest('hex');
    assert.equal(sig, expect);
    assert.equal(u.searchParams.get('apikey'), 'KEY');
    seen.push({ path: u.pathname, o, u });
    if (u.pathname.endsWith('/auth/token')) {
      const f = new URLSearchParams(o.body);
      assert.equal(f.get('grant_type'), 'password');
      return reply(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600 });
    }
    assert.equal(o.headers.Authorization, 'Bearer AT');
    if (u.pathname.endsWith('/films')) {
      assert.equal(u.searchParams.get('filmId'), 'tmdb:603');
      return reply(200, { items: [{ id: '2bbs', links: [{ type: 'letterboxd', url: 'https://letterboxd.com/film/the-matrix/' }] }] });
    }
    if (u.pathname.endsWith('/log-entries')) return new Response(null, { status: 204 });
    throw new Error('onverwacht ' + url);
  };
  const film = await api.filmFromTmdb(603);
  assert.deepEqual(film, { filmId: '2bbs', slug: 'the-matrix' });
  await api.logFilm({ filmId: film.filmId, date: '2026-12-17', tags: [] });
  const body = JSON.parse(seen.at(-1).o.body);
  assert.deepEqual(body, { filmId: '2bbs', diaryDetails: { diaryDate: '2026-12-17', rewatch: false }, like: false, tags: [] });
  assert.equal(store.data.letterboxd.refresh_token, 'RT');
});

test('API: 401 leidt tot vernieuwen en opnieuw proberen', async () => {
  const store = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'nlb-')));
  store.data.letterboxd = { access_token: 'OLD', refresh_token: 'RT', expires_at: Date.now() + 864e5 };
  const api = new LetterboxdApi({ apiKey: 'K', apiSecret: 'S', username: 'u', password: 'p' }, store);
  let posts = 0;
  globalThis.fetch = async (url, o) => {
    const u = new URL(url);
    if (u.pathname.endsWith('/auth/token')) {
      assert.equal(new URLSearchParams(o.body).get('grant_type'), 'refresh_token');
      return reply(200, { access_token: 'NEW', expires_in: 3600 });
    }
    posts++;
    return o.headers.Authorization === 'Bearer NEW' ? new Response(null, { status: 204 }) : reply(401, {});
  };
  await api.logFilm({ filmId: 'x', date: '2026-12-17' });
  assert.equal(posts, 2);
  assert.equal(store.data.letterboxd.access_token, 'NEW');
});
