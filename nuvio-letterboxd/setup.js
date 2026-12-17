// Eenmalige installatie: Trakt koppelen, Letterboxd-login testen, startmoment vastleggen.
import { loadConfig, makeLetterboxd } from './lib/config.js';
import { Store } from './lib/store.js';
import { Trakt } from './lib/trakt.js';
import readline from 'node:readline/promises';

async function pkceLogin(trakt) {
  const { url, verifier } = trakt.pkceStart();
  console.log('\n  1. Open deze link (op telefoon of pc) en klik op "Yes" / "Allow":\n');
  console.log('     ' + url + '\n');
  console.log('  2. Trakt toont daarna een code. Staat er geen code op de pagina maar wel een');
  console.log('     adres met "?code=...", kopieer dan het stuk na "code=".\n');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const code = await rl.question('  Plak de code hier: ');
  rl.close();
  await trakt.pkceFinish(code.replace(/^.*[?&]code=([^&]+).*$/, '$1'), verifier);
}

const cfg = loadConfig();
const store = new Store(cfg.dataDir);
const trakt = new Trakt(cfg.trakt, store);

if (!store.data.trakt || process.argv.includes('--relogin')) {
  console.log('Trakt koppelen…');
  let done = false;
  if (!process.argv.includes('--pkce')) {
    try {
      await trakt.deviceLogin((dc) => {
        console.log(`\n  Ga naar ${dc.verification_url} en vul deze code in:  ${dc.user_code}\n`);
      });
      done = true;
    } catch (e) {
      console.log(`Device-login lukt niet (${e.message}). Andere methode (PKCE):`);
    }
  }
  if (!done) await pkceLogin(trakt);
  console.log('Trakt gekoppeld.');
} else {
  console.log('Trakt is al gekoppeld (gebruik --relogin om opnieuw te koppelen).');
}

if (!store.data.startedAt || process.argv.includes('--reset-start')) {
  store.data.startedAt = new Date().toISOString();
  store.save();
}

if (cfg.mode === 'csv') {
  console.log('\nCSV-modus: films komen klaar te staan op de statuspagina om in Letterboxd te importeren.');
} else {
  console.log('Letterboxd-login testen…');
  try {
    const lb = await makeLetterboxd(cfg, store);
    await lb.login();
    if (cfg.mode === 'api') {
      const me = await lb.me();
      console.log(`Ingelogd via de Letterboxd-API als ${me?.username || cfg.letterboxd.username}.`);
    } else {
      console.log(`Ingelogd op Letterboxd als ${cfg.letterboxd.username}.`);
    }
  } catch (e) {
    console.log(`\nLetterboxd-login mislukt: ${e.message}`);
    console.log(cfg.mode === 'api'
      ? 'Controleer apiKey, apiSecret, gebruikersnaam en wachtwoord in config.json.'
      : 'Gebruik dan de CSV-modus: zet  "mode": "csv"  in config.json (zie README).');
    process.exitCode = 1;
  }
}
console.log(`\nFilms die je vanaf ${store.data.startedAt} kijkt worden meegenomen.`);
console.log('Start de addon met:  npm start');
