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

  // Recent gelogde films, nieuwste eerst.
  logged(limit = 100) {
    return Object.values(this.data.synced)
      .filter((e) => e.status === 'logged')
      .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''))
      .slice(0, limit);
  }
}
