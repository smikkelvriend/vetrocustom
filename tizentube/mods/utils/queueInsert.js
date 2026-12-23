// Puts `item` right after the video that is playing, so it plays next; at the end when that video is not queued.
export function insertAfterCurrent(videos, currentId, item) {
  const idOf = (v) => v?.tileRenderer?.contentId ?? v?.lockupViewModel?.contentId;
  const index = currentId ? videos.findIndex((v) => idOf(v) === currentId) : -1;
  const next = videos.slice();
  next.splice(index === -1 ? next.length : index + 1, 0, item);
  return next;
}

// Which queued video follows when `endedId` ends, or null when the queue is finished. `lastId` is the last queued video that
// was really watched; one that is no longer in the queue (from an earlier queue) does not count.
export function nextQueued(videos, endedId, lastId) {
  const at = (id) => (id ? videos.findIndex((v) => (v?.tileRenderer?.contentId ?? v?.lockupViewModel?.contentId) === id) : -1);
  const ended = at(endedId);
  return videos[(ended !== -1 ? ended : at(lastId)) + 1] || null;
}
