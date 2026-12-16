const MAX_ATTEMPTS = 5;

export function localDate(iso, timeZone) {
  // en-CA geeft YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

// Eén ronde: nieuwe Trakt-filmgeschiedenis -> Letterboxd-dagboek.
export async function syncOnce({ cfg, store, trakt, letterboxd, log = console.log }) {
  const { startedAt } = store.data;
  if (!startedAt) throw new Error('Geen startmoment. Draai eerst: npm run setup');

  const history = await trakt.movieHistorySince(startedAt);
  const done = Object.values(store.data.synced);
  let logged = 0;

  for (const item of history) {
    const key = String(item.id);
    if (store.data.synced[key]) continue;
    const fail = store.data.failures[key];
    if (fail && fail.attempts >= MAX_ATTEMPTS) continue;

    const m = item.movie;
    const date = localDate(item.watched_at, cfg.timezone);
    const entry = {
      historyId: item.id,
      title: m.title,
      year: m.year,
      imdb: m.ids.imdb,
      tmdb: m.ids.tmdb,
      watchedAt: item.watched_at,
      date,
    };
    const label = `${m.title} (${m.year}) op ${date}`;

    // Dezelfde film op dezelfde dag twee keer in Trakt (bv. scrobble + handmatig): één keer loggen.
    if (done.some((d) => d.tmdb === entry.tmdb && d.date === date && d.status === 'logged')) {
      store.data.synced[key] = { ...entry, status: 'duplicate' };
      store.save();
      continue;
    }
    if (!entry.tmdb) {
      store.data.synced[key] = { ...entry, status: 'skipped', reason: 'geen TMDb-id' };
      store.save();
      log(`Overgeslagen (geen TMDb-id): ${label}`);
      continue;
    }
    if (cfg.dryRun) {
      log(`[dryRun] Zou loggen: ${label}`);
      continue;
    }

    try {
      const film = await letterboxd.filmFromTmdb(entry.tmdb);
      await letterboxd.logFilm({ filmId: film.filmId, date, tags: cfg.tags });
      const result = { ...entry, slug: film.slug, status: 'logged', loggedAt: new Date().toISOString() };
      store.data.synced[key] = result;
      done.push(result);
      delete store.data.failures[key];
      store.save();
      logged++;
      log(`Gelogd op Letterboxd: ${label}`);
    } catch (e) {
      const attempts = (fail?.attempts || 0) + 1;
      store.data.failures[key] = { ...entry, attempts, error: e.message, at: new Date().toISOString() };
      store.save();
      log(`Mislukt (${attempts}/${MAX_ATTEMPTS}) ${label}: ${e.message}`);
    }
  }
  return { checked: history.length, logged };
}
