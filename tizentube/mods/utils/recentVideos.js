// The videos that were not watched to the end, for "Continue watching" in Arn0 Launcher: the stored positions (resumeStore.js) with a title.
const MAX_TITLES = 12;
export const MAX_RECENT = 5;

/** The titles with this video's added or renewed, the last one last. */
export function withTitle(titles, id, { title, author, duration } = {}) {
  if (!id || !title) return titles;
  const next = Object.assign({}, titles);
  delete next[id];
  next[id] = { title: String(title).slice(0, 100), author: String(author || '').slice(0, 60), duration: Math.round(duration) || 0 };
  const keys = Object.keys(next);
  for (let i = 0; i < keys.length - MAX_TITLES; i++) delete next[keys[i]];
  return next;
}

/** Newest first. positions: video id -> seconds, the last watched last. */
export function recentVideos(positions, titles) {
  return Object.keys(positions || {}).reverse()
    .filter((id) => titles && titles[id])
    .slice(0, MAX_RECENT)
    .map((id) => Object.assign({ id, seconds: positions[id] }, titles[id]));
}
