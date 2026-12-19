import { configRead, configWrite } from '../config.js';
import { remember, resumePoint } from '../utils/resumeStore.js';
import { videoIdFromLocation } from '../utils/playbackFormat.js';

const SAVE_EVERY_MS = 15000;
let lastSaved = 0;

const currentId = () => videoIdFromLocation(location.hash, location.search);

function save(video) {
  const id = currentId();
  if (!id || !configRead('resumeLocally')) return;
  const store = configRead('resumePositions');
  const next = remember(store, id, video.currentTime, video.duration);
  // Skip the write when nothing meaningful changed (configWrite serializes all settings).
  if (next[id] === store[id]) return;
  configWrite('resumePositions', next);
}

function attach(video) {
  video.addEventListener('loadedmetadata', () => {
    if (!configRead('resumeLocally')) return;
    const id = currentId();
    const target = id ? resumePoint(configRead('resumePositions'), id, video.duration, video.currentTime) : 0;
    if (target > 0) video.currentTime = target;
  });
  video.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (now - lastSaved < SAVE_EVERY_MS) return;
    lastSaved = now;
    save(video);
  });
  for (const type of ['pause', 'ended']) video.addEventListener(type, () => save(video));
}

if (typeof document !== 'undefined') {
  const timer = setInterval(() => {
    const video = document.querySelector('video');
    if (!video) return;
    clearInterval(timer);
    attach(video);
  }, 1000);
}
