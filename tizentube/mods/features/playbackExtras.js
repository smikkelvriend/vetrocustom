// Playback extras that use the same <video> element on Samsung Tizen and Android TV Cobalt.
// The on-screen end time and like/dislike counts were removed on purpose in this build:
// the owner does not want them, not even as an option. Only the sleep timer is left.
import { configRead, configWrite, configChangeEmitter } from '../config.js';
import { showToast } from '../ui/ytUI.js';
import { t } from '../translations/t.js';
import { isOverdue } from '../utils/playbackFormat.js';

let sleepTimer = null;
let sleepAt = 0;
// When the timer ends, kept outside the settings: the page can reload in between, and a TV that was switched off before
// the end must not start counting again the next day.
const SLEEP_AT_KEY = 'tt-sleep-at';

function store(value) {
    try {
        if (value) localStorage.setItem(SLEEP_AT_KEY, String(value));
        else localStorage.removeItem(SLEEP_AT_KEY);
    } catch (e) { /* private mode: the timer still works until the page reloads */ }
}

function finish() {
    if (isOverdue(sleepAt, Date.now())) {
        configWrite('sleepTimerMinutes', 0);
        return;
    }
    const video = document.querySelector('video');
    if (video) video.pause();
    showToast('TizenTube', t('toasts.sleepTimerDone'));
    configWrite('sleepTimerMinutes', 0);
}

function countTo(at) {
    if (sleepTimer) clearTimeout(sleepTimer);
    sleepTimer = null;
    sleepAt = at;
    store(at);
    if (at) sleepTimer = setTimeout(finish, Math.max(0, at - Date.now()));
}

export function sleepMinutesLeft() {
    return sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
}

// What is left of the timer when the app starts: the stored end if that is still to come, otherwise nothing.
export function resumedSleep(stored, now) {
    const at = Number(stored) || 0;
    return at > now ? at : 0;
}

configChangeEmitter.addEventListener('configChange', (event) => {
    if (event.detail?.key !== 'sleepTimerMinutes') return;
    const minutes = Number(configRead('sleepTimerMinutes')) || 0;
    countTo(minutes > 0 ? Date.now() + minutes * 60000 : 0);
});

function startPlaybackExtras() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    let stored = 0;
    try { stored = localStorage.getItem(SLEEP_AT_KEY); } catch (e) { /* none */ }
    const at = resumedSleep(stored, Date.now());
    if (at) countTo(at);
    else if (configRead('sleepTimerMinutes')) configWrite('sleepTimerMinutes', 0);
}

startPlaybackExtras();
