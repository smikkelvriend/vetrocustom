// Chapters from a video's description. YouTube's TV app does not get them for every video, while the maker has listed
// them in the text ("0:00 Intro"). Same rules as YouTube: the first one starts at 0:00, at least three, in order.

const TIME = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}';
const FIRST = new RegExp(`^[^\\w\\d]*(${TIME})(?!\\d)[^\\S\\n]*(?:[-–—to]+\\s*${TIME})?[\\])]*[\\s\\-–—:|.•]*(.*)$`);
const LAST = new RegExp(`^(.*?)[\\s\\-–—:|.•([]*(${TIME})[\\])]*\\s*$`);

// "1:02:44" → 3764; null when it is not a time.
export function secondsOf(text) {
  const clean = String(text || '').trim();
  if (!/^\d{1,3}(:\d{1,2}){1,2}$/.test(clean)) return null;
  return clean.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}

export function parseChapters(description) {
  const found = [];
  for (const raw of String(description || '').split('\n')) {
    const line = raw.trim();
    if (!line || line.length > 200) continue;
    let match = FIRST.exec(line);
    let entry = match && { start: secondsOf(match[1]), title: match[2] };
    if (!entry) {
      match = LAST.exec(line);
      entry = match && { start: secondsOf(match[2]), title: match[1].replace(/^[^\w\u00C0-\uFFFF"'(]+/, '') };
    }
    if (!entry || entry.start === null) continue;
    // YouTube marks bold text with asterisks.
    const title = entry.title.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    if (!title || /^https?:/.test(title)) continue;
    // The list starts at 0:00; times mentioned before it are something else.
    if (!found.length && entry.start !== 0) continue;
    if (found.length && entry.start <= found[found.length - 1].start) break;
    found.push({ start: entry.start, title });
  }
  return found.length >= 3 ? found : [];
}

export function chapterAt(chapters, seconds) {
  let current = null;
  for (const chapter of chapters) {
    if (chapter.start > seconds) break;
    current = chapter;
  }
  return current;
}

// Where the marks go on a bar of `width` px: one at every chapter start but the first, none closer than `gap` px.
export function chapterMarks(chapters, duration, width, gap = 12) {
  if (!(duration > 0) || !(width > 0)) return [];
  const marks = [];
  let last = 0;
  for (const { start } of chapters) {
    const x = Math.round((start / duration) * width);
    if (start <= 0 || x - last < gap || width - x < gap) continue;
    marks.push(x);
    last = x;
  }
  // Dozens of chapters (a music mix) would turn the bar into a dotted line; the name above it still tells where you are.
  if (width / (marks.length + 1) < 48) return [];
  return marks;
}

// Where a jump goes: `by` 1 is the next chapter, -1 the start of this one, or the one before when it has just begun.
export function chapterJump(chapters, seconds, by) {
  if (by > 0) return chapters.find((chapter) => chapter.start > seconds + 0.5) || null;
  const started = chapters.filter((chapter) => chapter.start <= seconds);
  const current = started[started.length - 1] || null;
  return current && seconds - current.start < 3 && started.length > 1 ? started[started.length - 2] : current;
}

export const chaptersOf = new Map(); // video id → chapters from its description

// 3725 → "1:02:05"
export function clockOf(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n) => (n < 10 ? '0' : '') + n;
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return (h ? h + ':' + two(m) : String(m)) + ':' + two(s % 60);
}
