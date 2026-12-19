import { configRead } from '../config.js';

// When the TV switches to another input or the app is sent to the background, keep the video from playing on.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !configRead('pauseWhenHidden')) return;
  const video = document.querySelector('video');
  if (video && !video.paused) video.pause();
});
