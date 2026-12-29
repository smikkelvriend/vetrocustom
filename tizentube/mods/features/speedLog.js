// Measures on this TV how long starting, opening a video and loading a page take, for "Speed measurement" in the settings.
// Kept in this TV's storage only; nothing is sent anywhere.
import { addTo, readStats, startTimes } from '../utils/speedStats.js';
import { videoIdFromLocation } from '../utils/playbackFormat.js';

const KEY = 'tizentube-speed';
const CONTENT = 'ytlr-tile-renderer, yt-lockup-view-model, ytlr-feed-nudge-renderer';
const PAGE_API = /\/youtubei\/v1\/(browse|search|next)\b/;
const MAX_WAIT_MS = 60000;

export function currentStats() {
    let text = null;
    try { text = localStorage[KEY]; } catch { /* no storage */ }
    return readStats(text || 'null');
}

function record(kind, value) {
    if (!value) return;
    try { localStorage[KEY] = JSON.stringify(addTo(currentStats(), kind, value)); } catch { /* storage full: no measurement */ }
}

function measureStart() {
    const script = Date.now();
    const page = window.performance?.timing?.navigationStart;
    // A reload of YouTube is not a start of the app.
    if (!page || window.performance.navigation?.type === 1) return;
    let touched = false;
    const onKey = () => { touched = true; };
    window.addEventListener('keydown', onKey, true);
    const look = () => {
        const home = Date.now();
        const found = document.querySelector(CONTENT);
        // Waiting for a choice (who is watching, signing in) says nothing about speed.
        if (!found && !touched && home - script < MAX_WAIT_MS) return setTimeout(look, 100);
        window.removeEventListener('keydown', onKey, true);
        if (!found || touched) return;
        const measured = { page, script, home };
        // In debug mode the start page's times are not there.
        if (location.hostname !== 'localhost') return record('starts', startTimes(measured));
        fetch('/tizentube/launch').then((r) => r.json()).then((launch) => {
            const times = startTimes(Object.assign(measured, launch));
            if (times && times.service !== undefined) record('starts', times);
        }).catch(() => { /* an older service still runs after an update: from the next start of the TV on */ });
    };
    look();
}

function measureVideos() {
    let since = 0;
    let id = null;
    window.addEventListener('hashchange', () => {
        const next = videoIdFromLocation(location.hash, location.search);
        if (next === id) return;
        id = next;
        since = id ? Date.now() : 0;
    }, true);
    // Media events do not bubble, but they can be caught on the way down.
    document.addEventListener('playing', () => {
        const took = since ? Date.now() - since : 0;
        since = 0;
        if (took > 0 && took < MAX_WAIT_MS) record('videos', took);
    }, true);
}

function measurePages() {
    if (typeof PerformanceObserver !== 'function') return; // Tizen 3 and older
    try {
        new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) if (PAGE_API.test(entry.name) && entry.duration > 0) record('pages', Math.round(entry.duration));
        }).observe({ entryTypes: ['resource'] });
    } catch { /* this engine cannot tell */ }
}

if (typeof document !== 'undefined') {
    measureStart();
    measureVideos();
    measurePages();
}
