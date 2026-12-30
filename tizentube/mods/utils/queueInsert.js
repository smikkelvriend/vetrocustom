export const queuedId = (v) => v?.tileRenderer?.contentId ?? v?.lockupViewModel?.contentId ?? null;
const indexIn = (videos, id) => (id ? videos.findIndex((v) => queuedId(v) === id) : -1);

// A video is in the queue once: what follows is looked up by its id, so a second copy would send the queue back to the
// first one, over and over.

// Puts `item` last. One that is still to come, or is playing now, stays where it is; the video that is playing but not
// queued yet goes in front of what is still to come, because the queue goes on after it.
export function addLast(videos, item, playingId, lastId) {
  const id = queuedId(item);
  const index = indexIn(videos, id);
  if (id && id === playingId) return index === -1 ? insertAfterCurrent(videos, null, item, lastId) : videos;
  const playing = indexIn(videos, playingId);
  if (index !== -1 && index >= (playing === -1 ? indexIn(videos, lastId) : playing)) return videos;
  return videos.filter((v, i) => i !== index).concat([item]);
}

// Puts `item` where the queue goes on when the video that is playing ends, so it plays next: the same place `nextQueued`
// looks, also when that video is not in the queue itself.
export function insertAfterCurrent(videos, currentId, item, lastId) {
  const id = queuedId(item);
  if (id && id === currentId && indexIn(videos, id) !== -1) return videos;
  const next = videos.filter((v) => !id || queuedId(v) !== id);
  const index = indexIn(next, currentId);
  next.splice((index === -1 ? indexIn(next, lastId) : index) + 1, 0, item);
  return next;
}

// Takes a video out. When it was the last one watched, the one before it takes over that place, so the queue goes on where
// it was: { videos, lastId }.
export function removeQueued(videos, id, lastId) {
  const index = indexIn(videos, id);
  if (index === -1) return { videos, lastId: id === lastId ? null : lastId };
  return { videos: videos.filter((v, i) => i !== index), lastId: id === lastId ? queuedId(videos[index - 1]) : lastId };
}

// Before a video is queued again: when it was the last one watched and something else is on now, it has to play once more, so
// the queue must not think it is still at that video.
export function forgetWatched(videos, item, playingId, lastId) {
  const id = queuedId(item);
  return id && id === lastId && id !== playingId ? removeQueued(videos, id, lastId) : { videos, lastId };
}

// Which queued video follows when `endedId` ends, or null when the queue is finished. `lastId` is the last queued video that
// was really watched; one that is no longer in the queue (from an earlier queue) does not count.
export function nextQueued(videos, endedId, lastId) {
  const at = (id) => indexIn(videos, id);
  const ended = at(endedId);
  return videos[(ended !== -1 ? ended : at(lastId)) + 1] || null;
}
