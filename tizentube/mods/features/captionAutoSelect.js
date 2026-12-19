import { configRead } from '../config.js';
import { EVENTS } from '../utils/Captions.js';
import { onPlayer } from '../utils/Player.js';
import { pickCaptionTrack, isSpokenLanguageWanted, isExcludedVideo } from '../utils/captionRules.js';

// Our own setOption fires a settings-changed event too; ignore events for this long afterwards.
const OWN_CHANGE_MS = 1500;

let currentVideo = null;
let handled = false;
let ownChangeUntil = 0;

function setTrack(player, track) {
  ownChangeUntil = Date.now() + OWN_CHANGE_MS;
  try {
    player.setOption('captions', 'track', track);
  } catch (err) {
    console.warn('[CaptionAuto] could not select a track', err);
  }
}

function apply(player) {
  if (!configRead('captionAutoSelect') || typeof player.getOption !== 'function' || typeof player.setOption !== 'function') return;
  const videoId = player.getVideoData?.()?.video_id;
  if (!videoId) return;
  if (videoId !== currentVideo) {
    currentVideo = videoId;
    handled = false;
  }
  if (handled) return;

  let tracks;
  try {
    tracks = player.getOption('captions', 'tracklist');
  } catch {
    return;
  }
  // The track list can arrive after the video starts; the tracklist-changed event calls back here.
  if (!Array.isArray(tracks) || !tracks.length) return;
  handled = true;

  const languages = configRead('captionLanguages');
  const video = { author: player.getVideoData?.()?.author, duration: player.getDuration?.() };
  if (isExcludedVideo(video, { skipMusic: configRead('captionSkipMusic'), skipShorts: configRead('captionSkipShorts') })) return;
  if (configRead('captionOffWhenNative') && isSpokenLanguageWanted(tracks, languages)) {
    setTrack(player, {});
    return;
  }

  const track = pickCaptionTrack(tracks, languages, {
    allowAuto: configRead('captionAllowAuto'),
    translateFallback: configRead('captionTranslateFallback'),
  });
  if (track) setTrack(player, track);
}

onPlayer((player) => {
  const run = () => apply(player);
  player.addEventListener(EVENTS.YT_STATE_CHANGE, run);
  player.addEventListener(EVENTS.YT_CAPTIONS_TRACKLIST_CHANGED, run);
  // A change we did not make means the viewer chose captions themselves: leave this video alone.
  player.addEventListener(EVENTS.YT_CAPTIONS_SETTINGS_CHANGED, () => {
    if (Date.now() > ownChangeUntil) handled = true;
  });
});
