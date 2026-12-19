// Puts `item` right after the video that is playing, so it plays next; at the end when that video is not queued.
export function insertAfterCurrent(videos, currentId, item) {
  const idOf = (v) => v?.tileRenderer?.contentId ?? v?.lockupViewModel?.contentId;
  const index = currentId ? videos.findIndex((v) => idOf(v) === currentId) : -1;
  const next = videos.slice();
  next.splice(index === -1 ? next.length : index + 1, 0, item);
  return next;
}
