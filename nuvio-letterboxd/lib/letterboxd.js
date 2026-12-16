// Letterboxd heeft geen openbare schrijf-API. Deze client doet wat de website
// zelf doet: inloggen met je account en een dagboekregel opslaan.

const BASE = 'https://letterboxd.com';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36';

export class LetterboxdError extends Error {}

export class Letterboxd {
  constructor({ username, password, authenticationCode = '' }) {
    this.username = username;
    this.password = password;
    this.authenticationCode = authenticationCode;
    this.cookies = new Map();
    this.csrf = null;
    this.loggedIn = false;
  }

  storeCookies(res) {
    for (const c of res.headers.getSetCookie()) {
      const pair = c.split(';')[0];
      const i = pair.indexOf('=');
      if (i < 1) continue;
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      if (!value || /max-age=0/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  // Volgt redirects zelf, zodat cookies van elke stap bewaard blijven.
  async request(path, { method = 'GET', form, xhr = false } = {}) {
    let url = new URL(path, BASE).toString();
    for (let hop = 0; hop < 6; hop++) {
      const headers = {
        'User-Agent': UA,
        'Accept-Language': 'en-GB,en;q=0.9',
        Accept: xhr
          ? 'application/json, text/javascript, */*; q=0.01'
          : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      };
      const cookie = this.cookieHeader();
      if (cookie) headers.Cookie = cookie;
      if (xhr) {
        headers['X-Requested-With'] = 'XMLHttpRequest';
        headers.Origin = BASE;
        headers.Referer = BASE + '/';
      }
      let body;
      if (form) {
        body = new URLSearchParams(form).toString();
        headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      }
      const res = await fetch(url, { method, headers, body, redirect: 'manual' });
      this.storeCookies(res);
      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url).toString();
        method = 'GET';
        form = undefined;
        continue;
      }
      const text = await res.text();
      if (res.status >= 400 && text.includes('Just a moment...')) {
        throw new LetterboxdError(
          'Letterboxd (Cloudflare) blokkeert dit verzoek. Draai de addon thuis op je eigen ' +
            'internetverbinding, niet op een cloudserver of VPN.'
        );
      }
      return { status: res.status, url, text };
    }
    throw new LetterboxdError(`Te veel redirects voor ${path}`);
  }

  csrfFrom(html) {
    const m =
      html.match(/supermodelCSRF\s*=\s*['"]([^'"]+)['"]/) ||
      html.match(/name="__csrf"\s+value="([^"]+)"/);
    return m?.[1] || this.cookies.get('com.xk72.webparts.csrf') || null;
  }

  static parseJson(text, what) {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return null;
    }
    const ok = typeof json.result === 'boolean' ? json.result : json.result !== 'error';
    if (!ok) {
      const msg = (json.messages || []).join(' ') || 'onbekende fout';
      throw new LetterboxdError(`${what}: ${msg.replace(/<[^>]+>/g, '')}`);
    }
    return json;
  }

  async login() {
    const home = await this.request('/');
    this.csrf = this.csrfFrom(home.text);
    if (!this.csrf) throw new LetterboxdError('Geen CSRF-token op letterboxd.com gevonden');
    const res = await this.request('/user/login.do', {
      method: 'POST',
      xhr: true,
      form: {
        __csrf: this.csrf,
        authenticationCode: this.authenticationCode,
        username: this.username,
        password: this.password,
      },
    });
    const json = Letterboxd.parseJson(res.text, 'Letterboxd login');
    if (!json) throw new LetterboxdError(`Letterboxd login: onverwacht antwoord (HTTP ${res.status})`);
    this.csrf = json.csrf || this.cookies.get('com.xk72.webparts.csrf') || this.csrf;
    this.loggedIn = true;
  }

  // TMDb-id -> { slug, filmId, title }. letterboxd.com/tmdb/<id> stuurt door naar de filmpagina.
  async filmFromTmdb(tmdbId) {
    const res = await this.request(`/tmdb/${tmdbId}/`);
    const slug = res.url.match(/letterboxd\.com\/film\/([^/]+)\//)?.[1];
    if (!slug) throw new LetterboxdError(`Film met TMDb-id ${tmdbId} niet gevonden op Letterboxd`);
    const filmId = findFilmId(res.text, slug);
    if (!filmId) throw new LetterboxdError(`Geen film-id gevonden op de pagina van ${slug}`);
    return { slug, filmId };
  }

  async logFilm({ filmId, date, tags = [] }, retried = false) {
    if (!this.loggedIn) await this.login();
    const res = await this.request('/s/save-diary-entry', {
      method: 'POST',
      xhr: true,
      form: {
        __csrf: this.csrf,
        json: 'true',
        viewingId: '',
        filmId,
        specifiedDate: 'true',
        viewingDateStr: date, // YYYY-MM-DD
        review: '',
        tags: tags.length ? `[${tags.join(',')}]` : '',
        rating: '0',
        liked: 'false',
      },
    });
    let json = null;
    try {
      json = Letterboxd.parseJson(res.text, 'Letterboxd opslaan');
    } catch (e) {
      if (retried) throw e;
    }
    if (json && res.status === 200) return json;
    if (retried) throw new LetterboxdError(`Letterboxd opslaan: HTTP ${res.status}`);
    // Sessie verlopen of CSRF ongeldig: opnieuw inloggen en één keer opnieuw proberen.
    this.loggedIn = false;
    return this.logFilm({ filmId, date, tags }, true);
  }
}

// Zoek het numerieke film-id in de HTML van de filmpagina. Neem bij voorkeur het
// element dat bij deze film hoort (niet een poster van een aanbevolen film).
export function findFilmId(html, slug) {
  const tags = html.match(/<[^>]+data-film-id="\d+"[^>]*>/g) || [];
  const own = tags.find(
    (t) =>
      t.includes(`"${slug}"`) ||
      t.includes(`"/film/${slug}/"`)
  );
  const pick = own || tags[0];
  return pick?.match(/data-film-id="(\d+)"/)?.[1] || null;
}
