// Local "continue where you left off" positions, keyed by video id (newest last, capped).
const MAX_VIDEOS = 100;
const MIN_SECONDS = 30; // earlier than this is not worth resuming
const END_MARGIN = 30; // within this of the end counts as finished

export function remember(store, videoId, seconds, duration) {
  const next = Object.assign({}, store);
  delete next[videoId]; // re-insert so the most recent video is last
  const finished = !(duration > 0) || seconds >= duration - END_MARGIN;
  if (videoId && seconds >= MIN_SECONDS && !finished) next[videoId] = Math.floor(seconds);
  const keys = Object.keys(next);
  for (let i = 0; i < keys.length - MAX_VIDEOS; i++) delete next[keys[i]];
  return next;
}

// Where to seek when a video starts, or 0 to start normally.
export function resumePoint(store, videoId, duration, currentTime) {
  const saved = store?.[videoId];
  if (!(saved >= MIN_SECONDS) || !(duration > 0) || saved >= duration - END_MARGIN) return 0;
  // The app already resumed (signed-in history) or the viewer already moved: leave it alone.
  return currentTime > 5 ? 0 : saved;
}
