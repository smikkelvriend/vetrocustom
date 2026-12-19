import { configChangeEmitter, configRead } from '../config.js';

configChangeEmitter.addEventListener('configChange', (event) => {
    const { key, value } = event.detail;
    if (key === 'enableWhoIsWatchingMenu') {
        disableWhosWatching(value);
    }
});

let interval;

const ACTION_NAMES = [
    'startup-screen-account-selector-with-guest',
    'whos_watching_fullscreen_zero_accounts',
    'startup-screen-signed-out-welcome-back',
];

function disableWhosWatching(value) {
    // Always stop a previous keep-alive ticker first. Otherwise turning the menu off (or
    // re-applying the setting) leaves the old interval resetting lastFired every minute.
    if (interval) {
        clearInterval(interval);
        interval = null;
    }
    const storedActions = localStorage['yt.leanback.default::recurring_actions'];
    if (!storedActions) return;

    let LeanbackRecurringActions;
    try {
        LeanbackRecurringActions = JSON.parse(storedActions);
    } catch (e) {
        console.warn('Unable to read YouTube recurring actions:', e);
        return;
    }
    const actions = LeanbackRecurringActions?.data?.data;
    if (!actions) return;
    const shouldPermanentlyEnable = configRead('permanentlyEnableWhoIsWatchingMenu');
    const date = new Date();
    const stamp = (time) => {
        for (const name of ACTION_NAMES) {
            if (actions[name]) actions[name].lastFired = time;
        }
        localStorage['yt.leanback.default::recurring_actions'] = JSON.stringify(LeanbackRecurringActions);
    };

    if (!value) {
        // Setting it after 7 days should be enough, as it'll get executed every time the app launches.
        date.setDate(date.getDate() + 7);
        stamp(date.getTime());
        return;
    }

    // Do nothing if the last fired action is less than 2 hours ago.
    const sinceLast = date.getTime() - actions['startup-screen-account-selector-with-guest']?.lastFired;
    if (sinceLast > 0 && sinceLast < 2 * 60 * 60 * 1000 && !shouldPermanentlyEnable) return;

    stamp(date.getTime());
    if (shouldPermanentlyEnable) {
        date.setDate(date.getDate() - 7);
        const stampOld = () => stamp(date.getTime());
        stampOld();
        interval = setInterval(stampOld, 60 * 1000);
    }
}

disableWhosWatching(configRead('enableWhoIsWatchingMenu'));
