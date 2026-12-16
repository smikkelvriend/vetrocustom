import fs from 'node:fs';
import path from 'node:path';

// Bewaart Trakt-tokens, het startmoment ("vanaf nu") en wat al gelogd is.
export class Store {
  constructor(dir) {
    this.file = path.join(dir, 'state.json');
    fs.mkdirSync(dir, { recursive: true });
    this.data = fs.existsSync(this.file)
      ? JSON.parse(fs.readFileSync(this.file, 'utf8'))
      : {};
    this.data.synced ||= {};   // trakt history id -> resultaat
    this.data.failures ||= {}; // trakt history id -> { attempts, error }
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }

  // Films die in Letterboxd staan of klaarstaan voor de CSV, nieuwste eerst.
  logged(limit = 100) {
    return Object.values(this.data.synced)
      .filter((e) => ['logged', 'pending', 'exported'].includes(e.status))
      .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''))
      .slice(0, limit);
  }

  // Nog niet geïmporteerd (CSV-modus), oudste eerst.
  pending() {
    return Object.values(this.data.synced)
      .filter((e) => e.status === 'pending')
      .sort((a, b) => a.watchedAt.localeCompare(b.watchedAt));
  }
}
