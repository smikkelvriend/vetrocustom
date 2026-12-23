// Two rows this build adds to the player's own settings menu (the gear): the chapters of the video, and the sleep timer,
// which otherwise sits deep in TizenTube's settings.
import { configRead, configWrite } from '../config.js';
import { sleepMinutesLeft } from '../features/playbackExtras.js';
import { chaptersOf, chapterAt, clockOf } from '../utils/chapters.js';
import { buttonItem, overlayPanelItemListRenderer, showModal, showToast } from './ytUI.js';
import { t } from '../translations/t.js';
import resolveCommand from '../resolveCommand.js';

export const SLEEP_MINUTES = [0, 15, 30, 45, 60, 90, 120];
const SLEEP = 'settings.options.misc.options.sleepTimer.';

const sleepName = (minutes) => (minutes > 0 ? t('settings.options.time.minutes', { count: minutes }) : t(SLEEP + 'off'));
const back = { signalAction: { signal: 'POPUP_BACK' } };
const run = (action, parameters) => ({ customAction: { action, parameters } });

// Under the list lies the gear menu, which would still show the old choice: close that too. YouTube takes two "back"
// commands in a row for one, so the second waits until the list is gone.
function closeGearMenu() {
  setTimeout(() => {
    const active = document.activeElement;
    if (active && active.closest && active.closest('ytlr-overlay-panel-renderer')) resolveCommand(back);
  }, 400);
}

function playingChapters() {
  const player = document.querySelector('.html5-video-player');
  const data = player && player.getVideoData ? player.getVideoData() : null;
  return (data && chaptersOf.get(data.video_id)) || [];
}

export function playerMenuRows() {
  const rows = [];
  const video = document.querySelector('video');
  const chapters = playingChapters();
  if (chapters.length && video) {
    const now = chapterAt(chapters, video.currentTime);
    rows.push(buttonItem({ title: t('player.chapters'), subtitle: now ? now.title : '' }, { icon: 'LIST', secondaryIcon: 'CHEVRON_RIGHT' }, [run('TT_CHAPTERS_SHOW')]));
  }
  rows.push(buttonItem({ title: t(SLEEP + 'title'), subtitle: sleepName(sleepMinutesLeft()) }, { icon: 'TIMER', secondaryIcon: 'CHEVRON_RIGHT' }, [run('TT_SLEEP_SHOW')]));
  return rows;
}

export function showChapters() {
  const chapters = playingChapters();
  const video = document.querySelector('video');
  if (!chapters.length || !video) return;
  const now = chapterAt(chapters, video.currentTime);
  const rows = chapters.map((chapter) => buttonItem({ title: chapter.title, subtitle: clockOf(chapter.start) }, null, [back, run('TT_SEEK', chapter.start)]));
  showModal(t('player.chapters'), overlayPanelItemListRenderer(rows, Math.max(0, chapters.indexOf(now))), 'tt-chapters');
}

export function showSleepTimer() {
  const rows = SLEEP_MINUTES.map((minutes) => buttonItem({ title: sleepName(minutes) }, null, [back, run('TT_SLEEP_SET', minutes)]));
  const current = sleepMinutesLeft() > 0 ? SLEEP_MINUTES.indexOf(Number(configRead('sleepTimerMinutes'))) : 0;
  showModal({ title: t(SLEEP + 'title'), subtitle: t(SLEEP + 'subtitle') }, overlayPanelItemListRenderer(rows, Math.max(0, current)), 'tt-player-sleep');
}

export function setSleepTimer(minutes) {
  closeGearMenu();
  configWrite('sleepTimerMinutes', minutes);
  showToast(t(SLEEP + 'title'), sleepName(minutes));
}

export function seekTo(seconds) {
  closeGearMenu();
  const video = document.querySelector('video');
  if (video) video.currentTime = seconds;
}
