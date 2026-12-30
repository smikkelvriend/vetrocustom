// What is known about DeArrow's answers, so the same video is not asked for again on every page, and pages do not wait for a
// server that is not there. For a video it knows nothing about the server answers 404.
const UNKNOWN_MS = 60 * 60 * 1000; // someone may add a title later
const MAX_UNKNOWN = 500;
const MAX_FAILURES = 4;
const PAUSE_MS = 60 * 1000;

export function brandingStore(limit, now = Date.now) {
  const known = new Map(); // videoID -> answer
  const unknown = new Map(); // videoID -> when that was said
  let failures = 0;
  let pausedUntil = 0;

  function put(map, max, key, value) {
    map.delete(key);
    map.set(key, value);
    while (map.size > max) map.delete(map.keys().next().value);
  }

  return {
    /** The answer, null when there is none to expect, or undefined when it has to be asked. */
    get(videoID) {
      if (known.has(videoID)) return known.get(videoID);
      if (unknown.has(videoID)) {
        if (now() - unknown.get(videoID) < UNKNOWN_MS) return null;
        unknown.delete(videoID);
      }
      return now() < pausedUntil ? null : undefined;
    },
    answered(videoID, data) {
      failures = 0;
      if (data && typeof data === 'object') put(known, limit(), videoID, data);
      else put(unknown, MAX_UNKNOWN, videoID, now());
    },
    /** No answer at all: after a few in a row, leave the server alone for a minute. */
    failed() {
      if (++failures < MAX_FAILURES) return;
      failures = 0;
      pausedUntil = now() + PAUSE_MS;
    },
  };
}
