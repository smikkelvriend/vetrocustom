// Rules shared by both update checks (the Android/Cobalt release updater and the repository version check):
// how often to look, what to do with a version the user skipped, and how release notes are shown on a TV.

export const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
export const REMIND_LATER_SECONDS = 24 * 60 * 60;

// A check is due unless the user said "remind me later" and that time has not come, or one ran less than 12 hours ago.
// A clock that moved backwards (lastCheck in the future) counts as due, so a wrong TV clock cannot stop checks for good.
export function isCheckDue({ now, lastCheck, remindUntilSeconds }) {
    if (typeof remindUntilSeconds === 'number' && remindUntilSeconds * 1000 > now) return false;
    if (typeof lastCheck === 'number' && lastCheck > 0 && lastCheck <= now && now - lastCheck < CHECK_INTERVAL_MS) return false;
    return true;
}

// An automatic check stays quiet about a skipped version. A manual check always shows what is there.
export function shouldAnnounce(version, skippedVersion, manual) {
    return manual || !skippedVersion || skippedVersion !== version;
}

// Release notes are Markdown; a TV overlay shows plain text. Keeps headings as lines, turns list markers into bullets,
// drops links' URLs, code fences and emphasis, and cuts at a word boundary.
export function plainNotes(markdown, maxLength = 700) {
    if (typeof markdown !== 'string') return '';
    const lines = markdown
        .replace(/\r\n?/g, '\n')
        .replace(/```[\s\S]*?```/g, '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/(\*\*|__)(.*?)\1/g, '$2')
        .replace(/^[ \t]{0,3}#{1,6}[ \t]*/gm, '')
        .replace(/^[ \t]*[-*+][ \t]+/gm, '\u2022 ')
        .split('\n')
        .map((line) => line.trim());
    const text = lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    if (text.length <= maxLength) return text;
    const cut = text.slice(0, maxLength);
    const space = cut.lastIndexOf(' ');
    return (space > maxLength * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.\u2022-]+$/, '') + '\u2026';
}

export function formatSize(bytes) {
    if (typeof bytes !== 'number' || !isFinite(bytes) || bytes <= 0) return '';
    const mb = bytes / (1024 * 1024);
    return mb >= 10 ? Math.round(mb) + ' MB' : mb.toFixed(1) + ' MB';
}

export function assetSize(assets, url) {
    if (!Array.isArray(assets)) return 0;
    const asset = assets.find((item) => item && item.browser_download_url === url);
    return asset && typeof asset.size === 'number' ? asset.size : 0;
}
