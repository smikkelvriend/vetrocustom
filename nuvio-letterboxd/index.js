import { loadConfig } from './lib/config.js';
import { Store } from './lib/store.js';
import { Trakt } from './lib/trakt.js';
import { Letterboxd } from './lib/letterboxd.js';
import { syncOnce } from './lib/sync.js';
import { createServer } from './lib/addon.js';

const cfg = loadConfig();
const store = new Store(cfg.dataDir);
const trakt = new Trakt(cfg.trakt, store);
const letterboxd = new Letterboxd(cfg.letterboxd);
const status = { lastRun: null, lastResult: null };
const log = (msg) => console.log(`[${new Date().toISOString()}] ${msg}`);

async function run() {
  try {
    const r = await syncOnce({ cfg, store, trakt, letterboxd, log });
    status.lastResult = `${r.checked} films in Trakt sinds start, ${r.logged} nieuw gelogd`;
  } catch (e) {
    status.lastResult = `fout: ${e.message}`;
    log(status.lastResult);
  }
  status.lastRun = new Date().toISOString();
}

if (process.argv.includes('--once')) {
  await run();
  log(status.lastResult);
} else {
  createServer({ cfg, store, status }).listen(cfg.port, () => {
    log(`Addon draait: http://localhost:${cfg.port}/  (manifest: /manifest.json)`);
  });
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    await run();
    running = false;
  };
  tick();
  setInterval(tick, cfg.intervalMinutes * 60 * 1000);
}
