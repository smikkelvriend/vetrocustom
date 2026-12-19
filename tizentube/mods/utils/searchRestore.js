import { importSettings } from './settingsBackup.js';

// A settings backup can be restored from the TV's own search box, which is the only text input on
// the device. Two forms, both matched strictly so ordinary searches are never touched:
//   tt1.<code>              the backup code itself
//   ttrestore <https url>   a link to a text file that contains the code (the host must allow CORS,
//                           for example a GitHub gist's raw link)
const CODE = /^tt1\.[A-Za-z0-9_-]+$/;
const LINK = /^ttrestore\s+(https?:\/\/\S+)$/i;
const MAX_REMOTE_CHARS = 200000;

export function parseRestoreQuery(query) {
  if (typeof query !== 'string') return null;
  const text = query.trim();
  // The code is shown in groups of letters; accept it with or without the spaces.
  const compact = /^tt1\./.test(text) ? text.replace(/\s+/g, '') : text;
  if (CODE.test(compact)) return { code: compact };
  const link = LINK.exec(text);
  return link ? { url: link[1] } : null;
}

let lastHandled = '';

/**
 * Acts on a submitted search query when it is a restore command.
 * @param {string} query
 * @param {{fetchText: function(string): Promise<string>, notify: function(boolean, object=): void}} io
 * @returns {boolean} whether the query was a restore command
 */
export function restoreFromQuery(query, io) {
  const command = parseRestoreQuery(query);
  if (!command) return false;
  // A request body can be serialized more than once; act on each typed command once.
  const key = query.trim();
  if (key === lastHandled) return true;
  lastHandled = key;

  const apply = (code) => {
    const result = importSettings(code);
    io.notify(result.ok, result);
  };
  if (command.code) {
    apply(command.code);
  } else {
    Promise.resolve()
      .then(() => io.fetchText(command.url))
      .then((text) => {
        if (typeof text !== 'string' || text.length > MAX_REMOTE_CHARS) throw new Error('bad payload');
        apply(text);
      })
      .catch(() => io.notify(false, { applied: [], skipped: [] }));
  }
  return true;
}
