// "Continue watching" in Arn0 Launcher (hold OK on TizenTube there): tells Vetro, on this same TV, which videos were not finished,
// and opens the one that was chosen when TizenTube was still open in the background. Nothing leaves the TV.
import { configRead, configChangeEmitter } from '../config.js';
import resolveCommand from '../resolveCommand.js';
import { hasPin } from '../utils/pin.js';
import { onPlayer } from '../utils/Player.js';
import { recentVideos, withTitle } from '../utils/recentVideos.js';
import { watchForVideo } from '../utils/wantedVideo.js';

const KEY = 'tizentube-titles';
let sent = null;

function titles() {
  try { return JSON.parse(localStorage[KEY] || '{}') || {}; } catch { return {}; }
}

function remember(player) {
  const data = player.getVideoData?.();
  if (!data?.video_id || !configRead('resumePositions')?.[data.video_id]) return;
  const known = titles();
  if (known[data.video_id] && Object.keys(known).pop() === data.video_id) return;
  const next = withTitle(known, data.video_id, { title: data.title, author: data.author, duration: player.getDuration?.() });
  try { localStorage[KEY] = JSON.stringify(next); } catch { /* storage full: this one is not offered */ }
}

function tell() {
  // Behind a PIN, or without "continue where you left off", nobody else gets to see what was watched.
  const list = hasPin() || !configRead('resumeLocally') ? [] : recentVideos(configRead('resumePositions'), titles());
  const text = JSON.stringify(list);
  if (text === sent) return;
  sent = text;
  // Also when the app is just leaving the screen: a normal request could be cut off then.
  if (navigator.sendBeacon && document.hidden) navigator.sendBeacon('/tizentube/recent', text);
  else fetch('/tizentube/recent', { method: 'POST', body: text }).then((r) => { if (!r.ok) sent = null; }, () => { sent = null; }); // no Vetro yet: told again with the next change
}

function openVideo(videoId) {
  if (!Object.keys(window._yttv || {}).some((key) => window._yttv[key]?.instance?.resolveCommand)) return false;
  resolveCommand({ watchEndpoint: { videoId } });
  return true;
}

if (typeof document !== 'undefined' && location.hostname === 'localhost') {
  let timer = null;
  const soon = () => {
    if (!timer) timer = setTimeout(() => { timer = null; tell(); }, 3000);
  };
  onPlayer((player) => configChangeEmitter.addEventListener('configChange', (event) => {
    const { key } = event.detail || {};
    if (key === 'resumePositions') remember(player);
    if (key === 'resumePositions' || key === 'resumeLocally') soon();
  }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tell();
    else look();
  });
  const look = watchForVideo({
    ask: () => fetch('/tizentube/open').then((r) => r.json()).then(({ v }) => v),
    open: openVideo,
    address: () => location.href,
    hidden: () => document.hidden,
    later: setTimeout.bind(window),
  });
  soon();
}
