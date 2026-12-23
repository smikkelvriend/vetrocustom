// Playback extras that use the same <video> element on Samsung Tizen and Android TV Cobalt.
// The on-screen end time and like/dislike counts were removed on purpose in this build:
// the owner does not want them, not even as an option. Only the sleep timer is left.
import { configRead, configWrite, configChangeEmitter } from '../config.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';

let sleepTimer = null;
let sleepAt = 0;

function armSleepTimer(minutes, schedule, pause) {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null;
    sleepAt = 0;
    const wait = Number(minutes) || 0;
    if (wait <= 0) return;
    sleepAt = Date.now() + wait * 60 * 1000;
    sleepTimer = schedule(() => {
        sleepTimer = null;
        sleepAt = 0;
        pause();
        showToast('TizenTube', t('toasts.sleepTimerDone'));
        configWrite('sleepTimerMinutes', 0);
    }, wait * 60 * 1000);
}

export function sleepMinutesLeft() {
    return sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
}

function armFromConfig() {
    armSleepTimer(configRead('sleepTimerMinutes'), setTimeout, () => {
        const video = document.querySelector('video');
        if (video) video.pause();
    });
}

configChangeEmitter.addEventListener('configChange', (event) => {
    if (event.detail?.key === 'sleepTimerMinutes') armFromConfig();
});

function startPlaybackExtras() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    armFromConfig();
}

startPlaybackExtras();
