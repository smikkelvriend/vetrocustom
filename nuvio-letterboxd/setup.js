// Eenmalige installatie: Trakt koppelen, Letterboxd-login testen, startmoment vastleggen.
import { loadConfig } from './lib/config.js';
import { Store } from './lib/store.js';
import { Trakt } from './lib/trakt.js';
import { Letterboxd } from './lib/letterboxd.js';

const cfg = loadConfig();
const store = new Store(cfg.dataDir);
const trakt = new Trakt(cfg.trakt, store);

if (!store.data.trakt || process.argv.includes('--relogin')) {
  console.log('Trakt koppelen…');
  await trakt.deviceLogin((dc) => {
    console.log(`\n  Ga naar ${dc.verification_url} en vul deze code in:  ${dc.user_code}\n`);
  });
  console.log('Trakt gekoppeld.');
} else {
  console.log('Trakt is al gekoppeld (gebruik --relogin om opnieuw te koppelen).');
}

console.log('Letterboxd-login testen…');
const lb = new Letterboxd(cfg.letterboxd);
await lb.login();
console.log(`Ingelogd op Letterboxd als ${cfg.letterboxd.username}.`);

if (!store.data.startedAt || process.argv.includes('--reset-start')) {
  store.data.startedAt = new Date().toISOString();
  store.save();
}
console.log(`\nKlaar. Films die je vanaf ${store.data.startedAt} kijkt worden gelogd.`);
console.log('Start de addon met:  npm start');
