import { configRead, configWrite } from '../config.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';
import { pickSpeed } from '../utils/channelSpeed.js';
import { playingVideoId } from '../utils/Player.js';
import { nextSpeed } from '../utils/remoteKeys.js';

const REWIND = 412; // Tizen MediaRewind
const FAST_FORWARD = 417; // Tizen MediaFastForward
const YELLOW = [405, 170];

function nameOf(evt) {
  if (evt.key === 'MediaRewind' || evt.keyCode === REWIND) return 'rewind';
  if (evt.key === 'MediaFastForward' || evt.keyCode === FAST_FORWARD) return 'forward';
  if (YELLOW.includes(evt.keyCode)) return 'speed';
  return null;
}

function onKey(evt) {
  const action = nameOf(evt);
  if (!action) return;
  const video = document.querySelector('video');
  if (!video) return;
  if (action === 'speed') {
    if (!configRead('speedCycleKey')) return;
    evt.preventDefault();
    evt.stopPropagation();
    if (evt.type !== 'keydown') return;
    const speed = nextSpeed(video.playbackRate);
    video.playbackRate = speed;
    configWrite('videoSpeed', speed);
    pickSpeed(playingVideoId(), speed);
    showToast('TizenTube', t('toasts.speedChanged', { speed }));
    return;
  }
  const step = Number(configRead('seekButtonSeconds'));
  if (!(step > 0)) return;
  evt.preventDefault();
  evt.stopPropagation();
  if (evt.type !== 'keydown') return;
  const target = video.currentTime + (action === 'forward' ? step : -step);
  video.currentTime = Math.max(0, isFinite(video.duration) ? Math.min(target, video.duration) : target);
}

if (typeof document !== 'undefined') document.addEventListener('keydown', onKey, true);
