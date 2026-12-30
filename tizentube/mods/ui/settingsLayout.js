// How the settings menu is grouped.
//
// settings.js builds every individual setting once, as a flat pool. This file says which menu each one belongs to and in
// what order, so moving a setting is a one-line change here and never touches how the setting itself works.
//
// A setting is found by its key: the config key it toggles (`value: 'enableShorts'`), else its `menuId`, else an `id` set
// with tag(). A setting that no menu lists lands in the last menu, so a new one is never lost, and the tests fail until it
// is placed on purpose.

export const MENUS = [
    {
        id: 'quality',
        icon: 'VIDEO_QUALITY',
        items: [
            'tt-max-video-resolution',
            'tt-preferred-video-quality',
            'tt-format-priority',
            'preferHighFrameRate',
            'tt-preferred-video-codec',
            'tt-preferred-audio-codec',
            'tt-preferred-audio-quality',
            'originalAudio',
            'autoFrameRate',
            'tt-auto-frame-rate-pause-duration',
        ],
    },
    {
        id: 'playback',
        icon: 'PLAY_CIRCLE',
        items: [
            'tt-speed-settings-increments',
            'resetSpeedEachVideo',
            'rememberSpeedPerChannel',
            'speedCycleKey',
            'tt-seek-buttons',
            'resumeLocally',
            'pauseWhenHidden',
            'enablePreviews',
            'tt-video-player-ui-patching',
            'hideRelatedVideosPlayer',
            'enableHideEndScreenCards',
            'enablePaidPromotionOverlay',
            'enableYouThereRenderer',
            'enableLongPress',
            'longPressExtras',
        ],
    },
    {
        id: 'captions',
        icon: 'CLOSED_CAPTION',
        items: ['tt-caption-rules', 'enableShowUserLanguage', 'enableShowOtherLanguages', 'enableCaptionStylePersistence'],
    },
    {
        id: 'feed',
        icon: 'SUBSCRIPTIONS',
        items: [
            'enableShorts',
            'hideShortsOnHome',
            'hideShortVideos',
            'hideLiveVideos',
            'enableHideWatchedVideos',
            'tt-hidden-videos',
            'tt-blocked-channels',
            'tt-blocked-keywords',
            'autoRemoveWatchLater',
            'tt-launch-to-on-startup',
            'reloadHomeOnStartup',
            'sortSubscriptionsByAlphabet',
            'sidebarItems',
            'sidebarOrder',
            'disableChannelsOnSidebar',
            'showSidebarRefresh',
        ],
    },
    {
        id: 'appearance',
        icon: 'TV',
        items: [
            'enableFixedUI',
            'trueBlackBackground',
            'tt-progress-bar-color',
            'tt-clock-settings',
            'tt-screen-dimming-settings',
            'hideYouTubeLogo',
            'enableHqThumbnails',
            'disableEnlargingThumbnails',
            'enableShrinkingThumbnails',
        ],
    },
    {
        id: 'security',
        icon: 'LOCK',
        items: ['pinSet', 'pinRemove', 'tt-whos-watching-menu-settings', 'enableSigninReminder'],
    },
    {
        id: 'device',
        icon: 'SETTINGS',
        items: ['tt-sleep-timer', 'speed', 'backup', 'showWelcomeToast'],
    },
];

// Every key the menus above claim, in order.
export function layoutKeys(menus = MENUS) {
    return menus.flatMap((menu) => menu.items);
}

// Marks a setting that has no config key or menuId of its own (a button, for example) so a menu can name it.
// The mark is not enumerable, so it never ends up in the JSON sent to YouTube's renderers.
export function tag(id, item) {
    Object.defineProperty(item, 'id', { value: id, enumerable: false });
    return item;
}

export function keyOf(item) {
    if (!item) return null;
    if (typeof item.value === 'string') return item.value;
    return item.menuId || item.id || null;
}

// Turns the flat pool of settings into the grouped menus. `describe(id)` gives a menu's { name, subtitle }.
// Returns { menus, unplaced }: unplaced are the keys that were in the pool but in no menu (they are appended to the last menu,
// together with any setting that has no key at all).
export function buildMenus(pool, describe, menus = MENUS) {
    const byKey = new Map();
    const unkeyed = [];
    for (const item of pool) {
        if (!item) continue;
        const key = keyOf(item);
        if (key) byKey.set(key, item);
        else unkeyed.push(item);
    }
    const used = new Set();
    const built = menus.map((menu) => {
        const options = [];
        for (const key of menu.items) {
            if (byKey.has(key) && !used.has(key)) {
                options.push(byKey.get(key));
                used.add(key);
            }
        }
        const { name, subtitle } = describe(menu.id);
        return { id: menu.id, name, subtitle, icon: menu.icon, value: null, options };
    });
    const unplaced = [...byKey.keys()].filter((key) => !used.has(key));
    built[built.length - 1].options.push(...unplaced.map((key) => byKey.get(key)), ...unkeyed);
    return { menus: built.filter((menu) => menu.options.length), unplaced };
}

// The row a menu with one choice opens on: the choice in use. Other menus open on their first row.
export function chosenRow(options, read) {
    if (!Array.isArray(options)) return 0;
    return Math.max(0, options.filter(Boolean).findIndex((option) => option.key != null && read(option.key) === option.value));
}
