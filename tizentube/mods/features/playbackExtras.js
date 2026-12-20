// Playback extras that use the same <video> element on Samsung Tizen and Android TV Cobalt.
// The on-screen end time and like/dislike counts were removed on purpose in this build:
// the owner does not want them, not even as an option. Only the sleep timer is left.
import { configRead, configWrite, configChangeEmitter } from '../config.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';

let sleepTimer = null;

function armSleepTimer(minutes, schedule, pause) {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null;
    const wait = Number(minutes) || 0;
    if (wait <= 0) return;
    sleepTimer = schedule(() => {
        sleepTimer = null;
        pause();
        showToast('TizenTube', t('toasts.sleepTimerDone'));
        configWrite('sleepTimerMinutes', 0);
    }, wait * 60 * 1000);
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
