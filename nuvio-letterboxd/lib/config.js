import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function loadConfig() {
  const file = process.env.CONFIG || path.join(root, 'config.json');
  if (!fs.existsSync(file)) {
    throw new Error(`Geen config gevonden op ${file}. Kopieer config.example.json naar config.json en vul hem in.`);
  }
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  cfg.timezone ||= 'Europe/Amsterdam';
  cfg.intervalMinutes = Math.max(1, Number(cfg.intervalMinutes) || 10);
  cfg.port = Number(process.env.PORT || cfg.port || 7000);
  cfg.tags ||= [];
  // api: eigen Letterboxd-API-sleutel; csv: handmatig importeren; direct: via de website.
  cfg.mode = cfg.mode === 'csv' ? 'csv' : cfg.letterboxd?.apiKey ? 'api' : 'direct';
  cfg.dataDir = process.env.DATA_DIR || path.join(root, 'data');
  for (const [k, v] of Object.entries({
    'trakt.clientId': cfg.trakt?.clientId,
    ...(cfg.mode === 'api' ? {
      'letterboxd.apiSecret': cfg.letterboxd?.apiSecret,
    } : {}),
    ...(cfg.mode === 'csv' ? {} : {
      'letterboxd.username': cfg.letterboxd?.username,
      'letterboxd.password': cfg.letterboxd?.password,
    }),
  })) {
    if (!v) throw new Error(`config.json: ${k} ontbreekt`);
  }
  return cfg;
}

export async function makeLetterboxd(cfg, store) {
  if (cfg.mode === 'api') {
    const { LetterboxdApi } = await import('./letterboxd-api.js');
    return new LetterboxdApi(cfg.letterboxd, store);
  }
  const { Letterboxd } = await import('./letterboxd.js');
  return new Letterboxd(cfg.letterboxd);
}
