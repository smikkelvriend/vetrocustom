// Hides videos by type (live streams, short-duration videos) using the time badge on a tile.
// Tiles come in two layouts: tileRenderer (overlay style LIVE/UPCOMING + "12:34" text) and
// lockupViewModel (a badge whose text is "12:34" or "LIVE").

const SHORT_VIDEO_SECONDS = 4 * 60; // YouTube's own "under 4 minutes" filter

function textOf(text) {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return String(text.simpleText ?? text.content ?? text.runs?.map((r) => r?.text ?? '').join('') ?? '');
}

function parseClock(label) {
  const parts = String(label).trim().split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\d{1,2}$/.test(p))) return 0;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

// -> { live: boolean, seconds: number } ; seconds is 0 when the tile shows no length.
export function readTimeBadge(item) {
  const labels = [];
  let live = false;

  for (const overlay of item?.tileRenderer?.header?.tileHeaderRenderer?.thumbnailOverlays ?? []) {
    const status = overlay?.thumbnailOverlayTimeStatusRenderer;
    if (!status) continue;
    if (status.style === 'LIVE' || status.style === 'UPCOMING') live = true;
    labels.push(textOf(status.text));
  }
  for (const overlay of item?.lockupViewModel?.contentImage?.thumbnailViewModel?.overlays ?? []) {
    for (const badge of overlay?.thumbnailBottomOverlayViewModel?.badges ?? []) {
      labels.push(textOf(badge?.thumbnailBadgeViewModel?.text));
    }
  }

  let seconds = 0;
  for (const label of labels) {
    if (/^(live|upcoming)$/i.test(label.trim())) live = true;
    else seconds = seconds || parseClock(label);
  }
  return { live, seconds };
}

export function removeByType(items, { hideLive = false, hideShort = false } = {}) {
  if (!Array.isArray(items) || (!hideLive && !hideShort)) return items;
  return items.filter((item) => {
    if (!item?.tileRenderer && !item?.lockupViewModel) return true;
    const { live, seconds } = readTimeBadge(item);
    if (hideLive && live) return false;
    return !(hideShort && seconds > 0 && seconds < SHORT_VIDEO_SECONDS);
  });
}

// The TV app's home page is the "what to watch" browse page, or the bare address before one loads.
export function isHomeHash(hash) {
  const h = String(hash || '');
  return h === '' || h === '#' || h === '#/' || /FEwhat_to_watch/i.test(h);
}
