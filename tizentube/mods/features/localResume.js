import { configRead, configWrite } from '../config.js';
import { remember, resumePoint } from '../utils/resumeStore.js';
import { videoIdFromLocation } from '../utils/playbackFormat.js';
import { playingVideoId } from '../utils/Player.js';

const SAVE_EVERY_MS = 15000;

// The video of the watch page, once the player has it too: after a jump to another video the address is ahead of the player.
function watchedId() {
  const id = videoIdFromLocation(location.hash, location.search);
  const playing = playingVideoId();
  return id && (!playing || playing === id) ? id : '';
}

export function attach(video) {
  let loadedId = ''; // the video these times belong to, whatever the address says by now
  let lastSaved = 0;

  const save = () => {
    const playing = playingVideoId();
    if (!loadedId || (playing && playing !== loadedId)) loadedId = watchedId();
    // Without a length the video is just being replaced: its time says nothing, and would wipe the stored position.
    if (!loadedId || !(video.duration > 0) || !configRead('resumeLocally')) return;
    const store = configRead('resumePositions');
    const next = remember(store, loadedId, video.currentTime, video.duration);
    // Skip the write when nothing meaningful changed (configWrite serializes all settings).
    if (next[loadedId] === store[loadedId]) return;
    configWrite('resumePositions', next);
  };

  video.addEventListener('emptied', () => { loadedId = ''; });
  video.addEventListener('loadedmetadata', () => {
    loadedId = watchedId();
    if (!loadedId || !configRead('resumeLocally')) return;
    const target = resumePoint(configRead('resumePositions'), loadedId, video.duration, video.currentTime);
    if (target > 0) video.currentTime = target;
  });
  video.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (now - lastSaved < SAVE_EVERY_MS) return;
    lastSaved = now;
    save();
  });
  for (const type of ['pause', 'ended']) video.addEventListener(type, save);
}

if (typeof document !== 'undefined') {
  const timer = setInterval(() => {
    const video = document.querySelector('video');
    if (!video) return;
    clearInterval(timer);
    attach(video);
  }, 1000);
}
