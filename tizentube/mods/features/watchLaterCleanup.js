import { configRead } from '../config.js';
import { EVENTS } from '../utils/Captions.js';
import { onPlayer } from '../utils/Player.js';
import { isWatchLaterPlayback } from '../utils/watchLater.js';
import { removeFromWatchLater } from '../utils/innerTubeCalls.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';

const ENDED = 0;
let removed = null;

function onStateChange(player) {
  if (!configRead('autoRemoveWatchLater')) return;
  const ended = player.getPlayerState?.() === ENDED || player.getPlayerStateObject?.()?.isEnded === true;
  if (!ended) return;
  const videoData = player.getVideoData?.();
  const videoId = videoData?.video_id;
  // Ended can be reported more than once for the same video.
  if (!videoId || videoId === removed || !isWatchLaterPlayback(videoData, window.location?.href)) return;
  removed = videoId;
  const warn = (err) => console.warn('[WatchLater] could not remove the video', err);
  try {
    removeFromWatchLater(videoId).then(() => showToast(t('toasts.removedFromWatchLater')), warn);
  } catch (err) {
    warn(err);
  }
}

onPlayer((player) => player.addEventListener(EVENTS.YT_STATE_CHANGE, () => onStateChange(player)));
