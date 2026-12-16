// Minimale Trakt-client: device-login, token vernieuwen, filmgeschiedenis lezen.
// Nuvio stuurt zelf wat je kijkt naar Trakt (scrobble); wij lezen dat hier terug.

const API = 'https://api.trakt.tv';
const UA = 'nuvio-letterboxd/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Trakt {
  constructor({ clientId, clientSecret }, store) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.store = store;
  }

  headers(auth = true) {
    const h = {
      'Content-Type': 'application/json',
      'trakt-api-version': '2',
      'trakt-api-key': this.clientId,
      'User-Agent': UA,
    };
    const t = this.store.data.trakt;
    if (auth && t?.access_token) h.Authorization = `Bearer ${t.access_token}`;
    return h;
  }

  async post(path, body, auth = false) {
    return fetch(API + path, {
      method: 'POST',
      headers: this.headers(auth),
      body: JSON.stringify(body),
    });
  }

  // Device-flow: toont een code die je op trakt.tv/activate invult.
  async deviceLogin(show) {
    const res = await this.post('/oauth/device/code', { client_id: this.clientId });
    if (!res.ok) throw new Error(`Trakt device code: HTTP ${res.status} (klopt clientId?)`);
    const dc = await res.json();
    show(dc);
    const deadline = Date.now() + dc.expires_in * 1000;
    let interval = dc.interval * 1000;
    while (Date.now() < deadline) {
      await sleep(interval);
      const r = await this.post('/oauth/device/token', {
        code: dc.device_code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      });
      if (r.status === 200) return this.saveTokens(await r.json());
      if (r.status === 400) continue; // nog niet bevestigd
      if (r.status === 429) { interval += 1000; continue; }
      const reasons = { 404: 'ongeldige code', 409: 'code al gebruikt', 410: 'code verlopen', 418: 'geweigerd' };
      throw new Error(`Trakt login mislukt: ${reasons[r.status] || 'HTTP ' + r.status}`);
    }
    throw new Error('Trakt login verlopen, probeer opnieuw');
  }

  saveTokens(t) {
    this.store.data.trakt = {
      access_token: t.access_token,
      refresh_token: t.refresh_token,
      expires_at: (t.created_at + t.expires_in) * 1000,
    };
    this.store.save();
  }

  async refresh() {
    const t = this.store.data.trakt;
    if (!t?.refresh_token) throw new Error('Geen Trakt-login. Draai eerst: npm run setup');
    const res = await this.post('/oauth/token', {
      refresh_token: t.refresh_token,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: 'urn:ietf:wg:oauth:2.0:oob',
      grant_type: 'refresh_token',
    });
    if (!res.ok) throw new Error(`Trakt token vernieuwen: HTTP ${res.status}. Draai npm run setup opnieuw.`);
    this.saveTokens(await res.json());
  }

  async get(path) {
    const t = this.store.data.trakt;
    if (!t?.access_token) throw new Error('Geen Trakt-login. Draai eerst: npm run setup');
    if (t.expires_at - Date.now() < 60 * 60 * 1000) await this.refresh();
    let res = await fetch(API + path, { headers: this.headers() });
    if (res.status === 401) {
      await this.refresh();
      res = await fetch(API + path, { headers: this.headers() });
    }
    if (!res.ok) throw new Error(`Trakt ${path}: HTTP ${res.status}`);
    return res;
  }

  // Alle bekeken films sinds `startAt` (ISO), oudste eerst.
  async movieHistorySince(startAt) {
    const items = [];
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({ start_at: startAt, page, limit: 100 });
      const res = await this.get(`/sync/history/movies?${q}`);
      items.push(...(await res.json()));
      const pages = Number(res.headers.get('x-pagination-page-count') || 1);
      if (page >= pages) break;
    }
    return items.sort((a, b) => a.watched_at.localeCompare(b.watched_at));
  }
}
