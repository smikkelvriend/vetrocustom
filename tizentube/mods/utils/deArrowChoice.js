// What DeArrow says about a video, https://wiki.sponsor.ajay.app/w/API_Docs/DeArrow: titles and thumbnails come best first, and
// the first one counts when it is locked or not voted down.
const trusted = (list) => {
  const first = Array.isArray(list) ? list[0] : null;
  return first && (first.locked || first.votes >= 0) ? first : null;
};

/** The title to show, or '' to keep YouTube's. A ">" before a word only tells an automatic formatter to leave that word alone. */
export function brandedTitle(data) {
  const best = trusted(data?.titles);
  if (!best || best.original || typeof best.title !== 'string') return '';
  return best.title.replace(/(^|\s)>(?=\S)/g, '$1').trim();
}

/**
 * The video time of the thumbnail to show, or null to keep YouTube's. Like DeArrow's default ("random time" fallback), a video
 * without a usable submitted thumbnail gets the frame at the random time the API picked for it. Videos the API has no record of
 * keep their thumbnail: the thumbnail server has no frame for them yet.
 */
export function brandedThumbnailTime(data) {
  const best = trusted(data?.thumbnails);
  if (best) return best.original ? null : best.timestamp ?? null;
  if (data?.randomTime != null && data.videoDuration > 0) return data.randomTime * data.videoDuration;
  return null;
}
