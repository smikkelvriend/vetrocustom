const linesOf = (label) => parseInt(label, 10) || 0;

// The player's name for the chosen quality ("720p" -> "hd720"). When the video does not have it: the best one below it,
// so a TV set to 1080p does not get 4K. When it only has better ones, the lowest of those.
export function pickQuality(available, preference) {
    const want = linesOf(preference);
    const offered = (available || []).filter((q) => q && q.quality && linesOf(q.qualityLabel) > 0);
    if (!want || !offered.length) return 'highres';
    const sorted = offered.slice().sort((a, b) => linesOf(b.qualityLabel) - linesOf(a.qualityLabel));
    return (sorted.find((q) => linesOf(q.qualityLabel) <= want) || sorted[sorted.length - 1]).quality;
}
