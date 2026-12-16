import http from 'node:http';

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
          description: `Gelogd op Letterboxd voor ${e.date}`,
        }));
      return json({ metas });
    }

    if (url.pathname === '/status.json') {
      return json({ ...status, startedAt: store.data.startedAt, failures: store.data.failures });
    }

    if (url.pathname === '/') {
      const rows = store
        .logged(50)
        .map(
          (e) =>
            `<tr><td>${escapeHtml(e.date)}</td><td><a href="https://letterboxd.com/film/${escapeHtml(e.slug)}/">${escapeHtml(e.title)}</a> (${escapeHtml(e.year)})</td></tr>`
        )
        .join('');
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
<p>Films gekeken vanaf <b>${escapeHtml(store.data.startedAt)}</b> worden elke ${cfg.intervalMinutes} min. gelogd${cfg.dryRun ? ' (<b>dryRun: er wordt niets opgeslagen</b>)' : ''}.</p>
<p>Laatste ronde: ${escapeHtml(status.lastRun || 'nog niet')} — ${escapeHtml(status.lastResult || '')}</p>
<p>Installeren in Nuvio: <code>http://&lt;ip-van-deze-computer&gt;:${cfg.port}/manifest.json</code></p>
${fails ? `<h2>Mislukt</h2><ul>${fails}</ul>` : ''}
<h2>Gelogd</h2><table>${rows || '<tr><td>Nog niets.</td></tr>'}</table>`
      );
    }

    send(404, 'text/plain', 'Not found');
  });
}
