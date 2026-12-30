// A copy of the settings at Vetro. The app's own storage goes when it is removed; the copy brings the settings back by itself
// after a new installation. Without Vetro every request fails quietly and nothing else changes.

const NEW_KEY = 'tt.copy.new'; // a new installation that has not been able to ask for the copy yet
const SEEN_KEY = 'tt.copy.at'; // the last copy from the dashboard this app took over
const RETRY_MS = [0, 4000, 15000, 60000, 60000]; // after a cold start Vetro can be up 100 s after the first apps (a QE43Q7F)
const SEND_AFTER_MS = 5000;

/**
 * @param {object} env
 * @param {(code?: string) => Promise<{saved: boolean, code?: string, by?: string, at?: number}>} env.request reads the copy, or writes it when given a code
 * @param {() => string} env.current the settings now, as a backup code
 * @param {(code: string) => boolean} env.restore puts a copy back; false when it cannot be read
 * @param {(changed: (byOwner?: boolean) => void) => void} env.onChange byOwner false: the app changed it itself
 * @param {() => void} env.reload
 */
export function keepSettingsCopy({ isNew, storage, request, current, restore, onChange, reload, later = setTimeout, cancel = clearTimeout }) {
  let last = current();
  let kept = null; // what the copy holds
  let touched = false;
  let timer = null;
  if (isNew) storage.setItem(NEW_KEY, '1');
  const fresh = () => storage.getItem(NEW_KEY) !== null;

  const send = () => {
    timer = null;
    const code = current();
    if (code === kept) return;
    request(code).then(() => { kept = code; }, () => { /* the next change or start sends it */ });
  };
  const sendSoon = () => {
    if (timer) cancel(timer);
    timer = later(send, SEND_AFTER_MS);
  };

  onChange((byOwner = true) => {
    const code = current();
    if (code === last) return; // a setting that is not part of the copy
    last = code;
    if (byOwner) touched = true;
    // On a new installation the old copy is only replaced once it is known what it holds.
    if (kept !== null) sendSoon();
  });

  const look = (attempt) => request().then((copy) => {
    // A settings file loaded in Vetro's dashboard counts on every installation, but once.
    const loaded = copy.by === 'dashboard' && String(copy.at) !== storage.getItem(SEEN_KEY);
    const wanted = (fresh() || loaded) && !touched;
    storage.removeItem(NEW_KEY);
    if (loaded) storage.setItem(SEEN_KEY, String(copy.at));
    kept = (copy.saved && copy.code) || '';
    if (wanted && kept && kept !== current() && restore(kept)) return reload();
    sendSoon();
  }, () => {
    if (attempt + 1 < RETRY_MS.length) later(() => look(attempt + 1), RETRY_MS[attempt + 1]);
  });
  return look(0);
}
