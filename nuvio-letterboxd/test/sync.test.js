import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.js';
import { Trakt } from '../lib/trakt.js';
import { Letterboxd, findFilmId } from '../lib/letterboxd.js';
import { syncOnce, localDate } from '../lib/sync.js';
import { createServer, manifest } from '../lib/addon.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nlb-'));

function reply(status, body, headers = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
}

// Nep-internet: Trakt + Letterboxd.
function fakeNet(history) {
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const u = new URL(url);
    calls.push({ url: u, opts });
    if (u.host === 'api.trakt.tv') {
      assert.equal(opts.headers.Authorization, 'Bearer AT');
      return reply(200, history, { 'x-pagination-page-count': '1' });
    }
    if (u.pathname === '/') {
      return reply(200, "<script>var supermodelCSRF = 'tok1';</script>", {
        'set-cookie': 'com.xk72.webparts.csrf=tok1; Path=/',
      });
    }
    if (u.pathname === '/user/login.do') {
      const f = new URLSearchParams(opts.body);
      assert.equal(f.get('__csrf'), 'tok1');
      assert.match(opts.headers.Cookie, /csrf=tok1/);
      return reply(200, { result: 'success', csrf: 'tok2' }, { 'set-cookie': 'letterboxd.user.CURRENT=sess; Path=/' });
    }
    if (u.pathname === '/tmdb/603/') return reply(302, '', { location: '/film/the-matrix/' });
    if (u.pathname === '/film/the-matrix/') {
      return reply(
        200,
        '<div data-film-id="999" data-film-slug="other"></div>' +
          '<div class="film-poster" data-film-id="51518" data-film-slug="the-matrix"></div>'
      );
    }
    if (u.pathname === '/s/save-diary-entry') {
      assert.match(opts.headers.Cookie, /CURRENT=sess/);
      return reply(200, { result: 'success' });
    }
    throw new Error('onverwacht verzoek ' + url);
  };
  return calls;
}

const matrix = (id, watched_at) => ({
  id,
  watched_at,
  movie: { title: 'The Matrix', year: 1999, ids: { tmdb: 603, imdb: 'tt0133093' } },
});

function setup(history, extra = {}) {
  const dir = tmp();
  const store = new Store(dir);
  store.data.startedAt = '2026-12-16T00:00:00.000Z';
  store.data.trakt = { access_token: 'AT', refresh_token: 'RT', expires_at: Date.now() + 864e5 };
  const cfg = { timezone: 'Europe/Amsterdam', tags: [], intervalMinutes: 10, port: 0, ...extra };
  const calls = fakeNet(history);
  const ctx = {
    cfg,
    store,
    trakt: new Trakt({ clientId: 'c', clientSecret: 's' }, store),
    letterboxd: new Letterboxd({ username: 'u', password: 'p' }),
    log: () => {},
  };
  return { ctx, calls, store };
}

test('localDate gebruikt de tijdzone', () => {
  assert.equal(localDate('2026-12-16T23:30:00Z', 'Europe/Amsterdam'), '2026-12-17');
});

test('findFilmId kiest het element van deze film', () => {
  assert.equal(findFilmId('<a data-film-id="1" data-item-link="/film/x/"><b data-film-id="2" data-item-link="/film/y/">', 'y'), '2');
});

test('logt nieuwe film één keer met de juiste velden', async () => {
  const { ctx, calls, store } = setup([matrix(1, '2026-12-16T21:00:00Z'), matrix(2, '2026-12-16T21:05:00Z')]);
  const r = await syncOnce(ctx);
  assert.equal(r.logged, 1);
  const saves = calls.filter((c) => c.url.pathname === '/s/save-diary-entry');
  assert.equal(saves.length, 1);
  const f = new URLSearchParams(saves[0].opts.body);
  assert.equal(f.get('filmId'), '51518');
  assert.equal(f.get('viewingDateStr'), '2026-12-16');
  assert.equal(f.get('specifiedDate'), 'true');
  assert.equal(f.get('__csrf'), 'tok2');
  assert.equal(store.data.synced['2'].status, 'duplicate');

  // Tweede ronde: niets nieuws.
  const again = await syncOnce(ctx);
  assert.equal(again.logged, 0);
  assert.equal(calls.filter((c) => c.url.pathname === '/s/save-diary-entry').length, 1);
});

test('dryRun slaat niets op', async () => {
  const { ctx, calls } = setup([matrix(1, '2026-12-16T21:00:00Z')], { dryRun: true });
  await syncOnce(ctx);
  assert.equal(calls.filter((c) => c.url.host === 'letterboxd.com').length, 0);
});

test('fout wordt bewaard en later opnieuw geprobeerd', async () => {
  const { ctx, store } = setup([matrix(1, '2026-12-16T21:00:00Z')]);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, o) =>
    new URL(url).pathname === '/s/save-diary-entry' ? reply(200, { result: 'error', messages: ['nope'] }) : realFetch(url, o);
  await syncOnce(ctx);
  assert.equal(store.data.failures['1'].attempts, 1);
  globalThis.fetch = realFetch;
  const r = await syncOnce(ctx);
  assert.equal(r.logged, 1);
  assert.equal(store.data.failures['1'], undefined);
});

test('addon-server: manifest en catalogus', async () => {
  const { ctx, store } = setup([matrix(1, '2026-12-16T21:00:00Z')]);
  await syncOnce(ctx);
  const server = createServer({ cfg: ctx.cfg, store, status: {} }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { request } = await import('node:http');
  const get = (p) =>
    new Promise((resolve) =>
      request(base + p, (res) => {
        let b = '';
        res.on('data', (d) => (b += d));
        res.on('end', () => resolve(b));
      }).end()
    );
  assert.deepEqual(JSON.parse(await get('/manifest.json')), manifest);
  const cat = JSON.parse(await get('/catalog/movie/letterboxd-logged.json'));
  assert.equal(cat.metas[0].id, 'tt0133093');
  assert.match(await get('/'), /The Matrix/);
  server.close();
});

test('PKCE: challenge en code-inwisseling zonder secret', async () => {
  const crypto = await import('node:crypto');
  const store = new Store(tmp());
  const t = new Trakt({ clientId: 'cid' }, store);
  const { url, verifier } = t.pkceStart();
  const u = new URL(url);
  assert.equal(u.searchParams.get('code_challenge'),
    crypto.createHash('sha256').update(verifier).digest('base64url'));
  assert.equal(u.searchParams.get('redirect_uri'), 'urn:ietf:wg:oauth:2.0:oob');
  let body;
  globalThis.fetch = async (_url, o) => {
    body = JSON.parse(o.body);
    return reply(200, { access_token: 'A', refresh_token: 'R', expires_in: 86400, created_at: 1 });
  };
  await t.pkceFinish(' abc ', verifier);
  assert.equal(body.code, 'abc');
  assert.equal(body.code_verifier, verifier);
  assert.equal('client_secret' in body, false);
  assert.equal(store.data.trakt.access_token, 'A');
});

test('CSV-modus: klaarzetten, downloaden, als geïmporteerd markeren', async () => {
  const { ctx, calls, store } = setup(
    [matrix(1, '2026-12-16T21:00:00Z'), { ...matrix(2, '2026-12-17T20:00:00Z'), movie: { title: 'Say "hi", world', year: 2020, ids: { tmdb: 5, imdb: 'tt5' } } }],
    { mode: 'csv', tags: ['nuvio'] }
  );
  const r = await syncOnce(ctx);
  assert.equal(r.logged, 2);
  assert.equal(calls.filter((c) => c.url.host === 'letterboxd.com').length, 0);
  assert.equal(store.pending().length, 2);

  const server = createServer({ cfg: ctx.cfg, store, status: {} }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { request } = await import('node:http');
  const call = (p, method = 'GET', body) =>
    new Promise((resolve) => {
      const rq = request(base + p, { method, headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {} }, (res) => {
        let b = '';
        res.on('data', (d) => (b += d));
        res.on('end', () => resolve({ status: res.statusCode, body: b }));
      });
      rq.end(body);
    });
  const csv = (await call('/letterboxd-import.csv')).body;
  assert.equal(csv, 'tmdbID,imdbID,Title,Year,WatchedDate,Tags\n603,tt0133093,The Matrix,1999,2026-12-16,nuvio\n5,tt5,"Say ""hi"", world",2020,2026-12-17,nuvio\n');
  assert.match((await call('/')).body, /Ik heb ze geïmporteerd/);
  const post = await call('/mark-imported', 'POST', 'id=1&id=2');
  assert.equal(post.status, 303);
  assert.equal(store.pending().length, 0);
  assert.equal(store.logged().length, 2);
  // Volgende ronde zet niets opnieuw klaar.
  assert.equal((await syncOnce(ctx)).logged, 0);
  server.close();
});
