// Order of the top-level settings menu: first the switch between the new and the original design, then how it plays, what is blocked, what the app looks like and shows, the TV and the app
// itself, and last the project (updates, about, links, support). Entries are tagged with an `id`; an unknown id keeps its place at the end.
export const SETTINGS_ORDER = [
    'design',
    'designs',
    'accent',
    'night',
    'quality',
    'playback',
    'captions',
    'adblock',
    'sponsorblock',
    'dearrow',
    'feed',
    'appearance',
    'security',
    'device',
    'language',
    'recache',
    'updates',
    'about',
    'links',
    'support',
];

export function orderSettings(settings) {
    const rank = (item) => {
        const i = SETTINGS_ORDER.indexOf(item && item.id);
        return i === -1 ? SETTINGS_ORDER.length : i;
    };
    return settings
        .filter(Boolean)
        .map((item, position) => ({ item, position }))
        .sort((a, b) => rank(a.item) - rank(b.item) || a.position - b.position)
        .map((entry) => entry.item);
}
