// Drops skippable segments shorter than minSeconds. Highlights (poi_highlight) are a single point and are always kept.
export function filterShortSegments(segments, minSeconds) {
  const min = Number(minSeconds);
  if (!(min > 0)) return segments;
  return segments.filter((segment) => {
    if (segment.category === 'poi_highlight') return true;
    const [start, end] = segment.segment;
    return end - start >= min;
  });
}

/** The video on a watch page's address ("#/watch?v=..."), or '' on any other page. */
export function watchedVideoId(hash) {
  const match = /^#?\/watch\?(?:[^#]*&)?v=([^&#]+)/.exec(String(hash || ''));
  return match ? match[1] : '';
}

// timeupdate, which schedules a skip, can fire just before the skip itself: look back a little.
const LOOK_BACK = 0.3;

/**
 * The next segment to skip, or null. Only `categories` count: a segment that stays (a highlight, one with its own button)
 * must not stand in the way of one that starts at the same moment.
 * `inside`: also one that `time` is already in, for when the segments arrive after the video has started.
 */
export function nextSkip(segments, categories, time, inside) {
  let next = null;
  for (const segment of segments || []) {
    const [start, end] = segment.segment;
    if (!categories.includes(segment.category) || !(end > start)) continue;
    if (inside ? end <= time + 1 : start <= time - LOOK_BACK || end <= time - LOOK_BACK) continue;
    if (!next || start < next.segment[0]) next = segment;
  }
  return next;
}
