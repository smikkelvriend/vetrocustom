import http from 'node:http';
import { toLetterboxdCsv } from './sync.js';

// Stremio-protocol-addon die Nuvio kan installeren: een catalogus "Gelogd op
// Letterboxd" met de films die deze addon in je dagboek heeft gezet.

export const manifest = {
  id: 'community.nuvio.letterboxd-sync',
  version: '1.0.0',
  name: 'Letterboxd Sync',
  description: 'Logt elke film die je in Nuvio uitkijkt in je Letterboxd-dagboek (via Trakt).',
  resources: ['catalog'],
  types: ['movie'],
  idPrefixes: ['tt'],
  catalogs: [{ type: 'movie', id: 'letterboxd-logged', name: 'Gelogd op Letterboxd' }],
  behaviorHints: { configurable: false },
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function createServer({ cfg, store, status }) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const send = (code, type, body) => {
      res.writeHead(code, {
        'Content-Type': type,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
      });
      res.end(body);
    };
    const json = (obj) => send(200, 'application/json; charset=utf-8', JSON.stringify(obj));

    if (url.pathname === '/manifest.json') return json(manifest);

    if (url.pathname.startsWith('/catalog/movie/letterboxd-logged')) {
      const metas = store
        .logged(100)
        .filter((e) => e.imdb)
        .map((e) => ({
          id: e.imdb,
          type: 'movie',
          name: e.title,
          releaseInfo: String(e.year ?? ''),
          poster: `https://images.metahub.space/poster/medium/${e.imdb}/img`,
          description:
            e.status === 'pending'
              ? `Gekeken op ${e.date}, nog niet geïmporteerd in Letterboxd`
              : `In je Letterboxd-dagboek op ${e.date}`,
        }));
      return json({ metas });
    }

    if (url.pathname === '/letterboxd-import.csv') {
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="letterboxd-import.csv"',
      });
      return res.end(toLetterboxdCsv(store.pending(), cfg.tags));
    }

    if (url.pathname === '/mark-imported' && req.method === 'POST') {
      // Alleen wat al in de lijst stond toen de pagina werd geopend (ids in de form).
      let body = '';
      req.on('data', (d) => (body += d));
      req.on('end', () => {
        const ids = new URLSearchParams(body).getAll('id');
        for (const id of ids) {
          const e = store.data.synced[id];
          if (e?.status === 'pending') {
            e.status = 'exported';
            e.importedAt = new Date().toISOString();
          }
        }
        store.save();
        res.writeHead(303, { Location: '/' });
        res.end();
      });
      return;
    }

    if (url.pathname === '/status.json') {
      return json({ ...status, startedAt: store.data.startedAt, failures: store.data.failures });
    }

    if (url.pathname === '/') {
      const link = (e) =>
        e.slug
          ? `<a href="https://letterboxd.com/film/${escapeHtml(e.slug)}/">${escapeHtml(e.title)}</a>`
          : `<a href="https://letterboxd.com/tmdb/${escapeHtml(e.tmdb)}/">${escapeHtml(e.title)}</a>`;
      const rows = store
        .logged(50)
        .map(
          (e) =>
            `<tr><td>${escapeHtml(e.date)}</td><td>${link(e)} (${escapeHtml(e.year)})</td><td>${e.status === 'pending' ? 'nog importeren' : ''}</td></tr>`
        )
        .join('');
      const pending = store.pending();
      const csvBlock =
        cfg.mode !== 'csv' && !pending.length
          ? ''
          : `<h2>Importeren in Letterboxd</h2>
<p><b>${pending.length}</b> film(s) klaar om te importeren.</p>
${pending.length ? `<ol>
<li><a href="/letterboxd-import.csv">Download letterboxd-import.csv</a></li>
<li>Open <a href="https://letterboxd.com/import/" target="_blank">letterboxd.com/import</a>, kies het bestand en klik op Import.</li>
<li>Daarna hier: <form method="post" action="/mark-imported" style="display:inline">${pending
              .map((e) => `<input type="hidden" name="id" value="${escapeHtml(e.historyId)}">`)
              .join('')}<button>Ik heb ze geïmporteerd</button></form></li>
</ol>` : ''}`;
      const fails = Object.values(store.data.failures)
        .map((f) => `<li>${escapeHtml(f.title)} (${escapeHtml(f.date)}): ${escapeHtml(f.error)} [${f.attempts}x]</li>`)
        .join('');
      return send(
        200,
        'text/html; charset=utf-8',
        `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Letterboxd Sync</title>
<style>body{font:15px system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}td{padding:.2rem .6rem}code{background:#eee;padding:.1rem .3rem}</style>
<h1>Letterboxd Sync</h1>
<p>Films gekeken vanaf <b>${escapeHtml(store.data.startedAt)}</b> worden elke ${cfg.intervalMinutes} min. ${cfg.mode === 'csv' ? 'klaargezet voor import' : 'gelogd'}${cfg.dryRun ? ' (<b>dryRun: er wordt niets opgeslagen</b>)' : ''}.</p>
<p>Laatste ronde: ${escapeHtml(status.lastRun || 'nog niet')} — ${escapeHtml(status.lastResult || '')}</p>
<p>Installeren in Nuvio: <code>http://&lt;ip-van-deze-computer&gt;:${cfg.port}/manifest.json</code></p>
${csvBlock}
${fails ? `<h2>Mislukt</h2><ul>${fails}</ul>` : ''}
<h2>Gelogd</h2><table>${rows || '<tr><td>Nog niets.</td></tr>'}</table>`
      );
    }

    send(404, 'text/plain', 'Not found');
  });
}
