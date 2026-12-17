// Officiële Letterboxd-API (api.letterboxd.com) met je eigen API-sleutel en -secret.
// Elk verzoek wordt ondertekend: HMAC-SHA256 over "METHODE\0URL\0BODY".

import crypto from 'node:crypto';

const BASE = 'https://api.letterboxd.com/api/v0';

export class LetterboxdApiError extends Error {}

export class LetterboxdApi {
  constructor({ apiKey, apiSecret, username, password }, store) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.username = username;
    this.password = password;
    this.store = store;
  }

  get tokens() {
    return this.store.data.letterboxd;
  }

  sign(method, url, body) {
    return crypto.createHmac('sha256', this.apiSecret).update(`${method}\0${url}\0${body}`).digest('hex');
  }

  async send(method, path, { query = {}, json, form, auth = true } = {}) {
    const q = new URLSearchParams(query);
    q.set('apikey', this.apiKey);
    q.set('nonce', crypto.randomUUID());
    q.set('timestamp', String(Math.floor(Date.now() / 1000)));
    let url = `${BASE}${path}?${q}`;
    const headers = { Accept: 'application/json' };
    let body = '';
    if (form) {
      body = new URLSearchParams(form).toString();
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (json) {
      body = JSON.stringify(json);
      headers['Content-Type'] = 'application/json';
    }
    url += `&signature=${this.sign(method, url, body)}`;
    if (auth && this.tokens?.access_token) headers.Authorization = `Bearer ${this.tokens.access_token}`;
    return fetch(url, { method, headers, body: body || undefined });
  }

  static async error(res, what) {
    const text = await res.text().catch(() => '');
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = j.message || j.error_description || j.error || text;
    } catch {}
    return new LetterboxdApiError(`${what}: HTTP ${res.status} ${String(msg).slice(0, 200)}`.trim());
  }

  saveTokens(t) {
    this.store.data.letterboxd = {
      access_token: t.access_token,
      refresh_token: t.refresh_token || this.tokens?.refresh_token,
      expires_at: Date.now() + (t.expires_in || 3600) * 1000,
    };
    this.store.save();
  }

  async login() {
    const res = await this.send('POST', '/auth/token', {
      auth: false,
      form: { grant_type: 'password', username: this.username, password: this.password },
    });
    if (!res.ok) throw await LetterboxdApi.error(res, 'Letterboxd-login');
    this.saveTokens(await res.json());
  }

  async refresh() {
    if (!this.tokens?.refresh_token) return this.login();
    const res = await this.send('POST', '/auth/token', {
      auth: false,
      form: { grant_type: 'refresh_token', refresh_token: this.tokens.refresh_token },
    });
    if (!res.ok) return this.login();
    this.saveTokens(await res.json());
  }

  // Verzoek met geldige token; bij 401 één keer vernieuwen en opnieuw.
  async call(method, path, opts) {
    if (!this.tokens?.access_token) await this.login();
    else if (this.tokens.expires_at - Date.now() < 60_000) await this.refresh();
    let res = await this.send(method, path, opts);
    if (res.status === 401) {
      await this.refresh();
      res = await this.send(method, path, opts);
    }
    return res;
  }

  async me() {
    const res = await this.call('GET', '/me');
    if (!res.ok) throw await LetterboxdApi.error(res, 'Letterboxd /me');
    return (await res.json()).member;
  }

  // TMDb-id -> { filmId (LID), slug }
  async filmFromTmdb(tmdbId) {
    const res = await this.call('GET', '/films', { query: { filmId: `tmdb:${tmdbId}`, perPage: '1' } });
    if (!res.ok) throw await LetterboxdApi.error(res, 'Film opzoeken');
    const film = (await res.json()).items?.[0];
    if (!film) throw new LetterboxdApiError(`Film met TMDb-id ${tmdbId} niet gevonden op Letterboxd`);
    const link = (film.links || []).find((l) => l.type === 'letterboxd')?.url || '';
    return { filmId: film.id, slug: link.match(/\/film\/([^/]+)\//)?.[1] };
  }

  async logFilm({ filmId, date, tags = [] }) {
    const res = await this.call('POST', '/log-entries', {
      json: { filmId, diaryDetails: { diaryDate: date, rewatch: false }, like: false, tags },
    });
    if (!res.ok) throw await LetterboxdApi.error(res, 'Dagboek opslaan');
  }
}
