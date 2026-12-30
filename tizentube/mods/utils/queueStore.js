// Keeps the queue when the app is closed or the TV goes off. Only for the same evening: a video of days ago must not start by
// itself after another one ends.
const KEY = 'tt-queue';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const MAX_VIDEOS = 50;

// Not kept: the long-press menu (made again when the queue is shown) and the player's address, which is long and expires.
const slim = (key, value) => (key === 'onLongPressCommand' || key === 'onLongPress' || key === 'watchEndpointSupportedOnesieConfig' ? undefined : value);

export function saveQueue(queue, storage = window.localStorage, now = Date.now()) {
  try {
    if (!queue.videos.length) return storage.removeItem(KEY);
    storage.setItem(KEY, JSON.stringify({ at: now, lastVideoId: queue.lastVideoId, videos: queue.videos.slice(-MAX_VIDEOS) }, slim));
  } catch (err) {
    console.warn('TizenTube: the queue could not be kept:', err); // storage full: the queue still works until the app closes
  }
}

export function loadQueue(storage = window.localStorage, now = Date.now()) {
  const empty = { videos: [], lastVideoId: null };
  try {
    const text = storage.getItem(KEY);
    if (!text) return empty;
    const saved = JSON.parse(text);
    const age = now - saved.at;
    if (!(age >= 0 && age < MAX_AGE_MS) || !Array.isArray(saved.videos)) return empty;
    return { videos: saved.videos.filter((v) => v && (v.tileRenderer || v.lockupViewModel)), lastVideoId: saved.lastVideoId || null };
  } catch {
    return empty;
  }
}
