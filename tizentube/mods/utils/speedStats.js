// What the speed measurement keeps (features/speedLog.js) and how it is told. All times in ms.
const KEEP = { starts: 10, videos: 20, pages: 20 };

export function emptyStats() {
    return { starts: [], videos: [], pages: [] };
}

export function readStats(text) {
    let saved = null;
    try { saved = JSON.parse(text); } catch { /* nothing usable saved yet */ }
    const stats = emptyStats();
    for (const kind in stats) if (saved && Array.isArray(saved[kind])) stats[kind] = saved[kind].slice(-KEEP[kind]);
    return stats;
}

export function addTo(stats, kind, value) {
    return Object.assign({}, stats, { [kind]: stats[kind].concat([value]).slice(-KEEP[kind]) });
}

// One start, from clock times: launch and service come from the start page (absent in debug mode), the rest from this page.
// The start page's times only count when they belong to this page.
export function startTimes({ launch, service, page, script, home }) {
    const known = launch > 0 && service >= launch && page >= service && page - launch < 120000;
    const from = known ? launch : page;
    const out = { total: home - from, script: script - page, home: home - script };
    if (known) Object.assign(out, { service: service - launch, network: page - service });
    return Object.keys(out).every((key) => out[key] >= 0) ? out : null;
}

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const seconds = (ms) => (ms / 1000).toFixed(1);

// The lines on screen. t: the translate function.
export function speedLines(stats, t) {
    const line = (key, ms, count) => t(`speed.${key}`, { seconds: seconds(ms), count });
    const lines = [];
    const last = stats.starts[stats.starts.length - 1];
    if (last) {
        lines.push(line('lastStart', last.total));
        for (const part of ['service', 'network', 'script', 'home']) if (last[part] !== undefined) lines.push('- ' + line(part, last[part]));
        lines.push(line('starts', average(stats.starts.map((start) => start.total)), stats.starts.length));
    }
    if (stats.videos.length) lines.push(line('videos', average(stats.videos), stats.videos.length));
    if (stats.pages.length) lines.push(line('pages', average(stats.pages), stats.pages.length));
    return lines.length ? lines : [t('speed.none')];
}
