// The new design's home page: one grid of recommended videos instead of rows of shelves.
//
// YouTube's TV app draws a gridRenderer natively (the same grid as Subscriptions), so focus, Up/Down keeping
// the column, long press, inline previews and "load more" all keep working. These functions only reshape the
// response; they never build UI of their own. Everything here is pure so the tests can run it without a browser.

import { readTimeBadge } from './contentFilter.js';

// YouTube's lists, or an empty one when it sends something else: one odd item must never cost the whole page.
const arr = (value) => (Array.isArray(value) ? value : []);

// Browse ids of the home page: signed in it is "what to watch", as a guest the bare topics page.
export const HOME_BROWSE_IDS = ['FEwhat_to_watch', 'FEtopics'];

// YouTube TV lays out normal (widescreen) video tiles in a grid three to a row; the column count is fixed in the
// app for this tile size, so the design follows it.
export const GRID_COLUMNS = 3;

// Fewer videos than this and the home page is left as YouTube sent it (a guest "sign in" page, an error page).
const MIN_GRID_ITEMS = 3;

// Lines carry their own dots between parts ("7.5M views", "•", "10 hours ago").
const SEPARATOR = /^[\s•·|]+$/;

function textOf(text) {
  if (!text) return '';
  if (typeof text === 'string') return text;
  return String(text.simpleText ?? text.content ?? text.runs?.map((r) => r?.text ?? '').join('') ?? '');
}

// The browse id the response was made for, from YouTube's own tracking parameters.
export function browseIdOf(r) {
  for (const service of arr(r?.responseContext?.serviceTrackingParams)) {
    for (const param of arr(service?.params)) {
      if (param?.key === 'browse_id' && param.value) return String(param.value);
    }
  }
  return null;
}

// The browse id in the app's address ("#/browse?c=FEtopics_gaming"), '' for the bare start address.
export function browseIdFromHash(hash) {
  const h = String(hash || '');
  const match = /[?&]c=([^&]+)/.exec(h);
  if (match) return decodeURIComponent(match[1]);
  // The start page has no path; YouTube may add parameters to it ("#/?launch=menu").
  const path = h.replace(/^#/, '').split('?')[0];
  return path === '' || path === '/' ? '' : null;
}

export function isHomeBrowseId(id, extraIds = []) {
  return !!id && (HOME_BROWSE_IDS.includes(id) || extraIds.includes(id));
}

export function isShortItem(item) {
  return item?.tileRenderer?.tvhtml5ShelfRendererType === 'TVHTML5_TILE_RENDERER_TYPE_SHORTS'
    || item?.tileRenderer?.style === 'TILE_STYLE_YTLR_SHORTS'
    || item?.lockupViewModel?.contentType === 'LOCKUP_CONTENT_TYPE_SHORT'
    || !!item?.tileRenderer?.onSelectCommand?.reelWatchEndpoint;
}

export function videoIdOf(item) {
  const tile = item?.tileRenderer;
  if (tile) {
    if (tile.contentType && tile.contentType !== 'TILE_CONTENT_TYPE_VIDEO') return null;
    return tile.onSelectCommand?.watchEndpoint?.videoId ?? (tile.contentType ? tile.contentId : null) ?? null;
  }
  const lockup = item?.lockupViewModel;
  if (lockup && lockup.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') return lockup.contentId ?? null;
  return null;
}

// A regular video or live stream the grid can show: not a Short, playlist, channel, mix or promo.
export function isGridVideo(item) {
  return !!videoIdOf(item) && !isShortItem(item);
}

// Every video of the home shelves, in order, without duplicates.
export function collectVideos(sections, seen = new Set()) {
  const out = [];
  for (const section of arr(sections)) {
    const shelf = section?.shelfRenderer;
    if (!shelf || shelf.tvhtml5ShelfRendererType === 'TVHTML5_SHELF_RENDERER_TYPE_SHORTS') continue;
    const items = arr(shelf.content?.horizontalListRenderer?.items ?? shelf.content?.gridRenderer?.items);
    for (const item of items) {
      if (!isGridVideo(item)) continue;
      const id = videoIdOf(item);
      if (seen.has(id)) continue;
      seen.add(id);
      twoLineMetadata(item);
      out.push(item);
    }
  }
  return out;
}

// Under each tile, as designed: the channel on its own line, then "views · age". YouTube sends one line
// ("Channel   ▷ 585K   12h ago"); its parts are regrouped, never rewritten, so every language keeps working.
// The age uses its spoken label ("12 hours ago" over "12h ago"). Anything that does not look like that
// (several lines, a badge first) is left as YouTube sent it.
export function twoLineMetadata(item) {
  const meta = item?.tileRenderer?.metadata?.tileMetadataRenderer;
  const lines = meta?.lines;
  if (!Array.isArray(lines) || lines.length !== 1) return false;
  const parts = lines[0]?.lineRenderer?.items;
  if (!Array.isArray(parts) || !parts.length) return false;
  const groups = [[]];
  for (const part of parts) {
    const text = part?.lineItemRenderer?.text;
    const isSeparator = text && !part.lineItemRenderer.icon && !part.lineItemRenderer.badge
      && SEPARATOR.test(String(textOf(text)).replace(/\u00a0/g, ' ') || ' ');
    if (isSeparator) { if (groups[groups.length - 1].length) groups.push([]); continue; }
    groups[groups.length - 1].push(part);
  }
  if (!groups[groups.length - 1].length) groups.pop();
  const first = groups[0];
  const channel = first && first.length === 1 && first[0].lineItemRenderer?.text && !first[0].lineItemRenderer.icon
    ? textOf(first[0].lineItemRenderer.text).trim() : '';
  if (!channel || groups.length < 2) return false;
  const second = [];
  groups.slice(1).forEach((group, index) => {
    if (index) second.push({ lineItemRenderer: { text: { simpleText: ' · ' } } });
    for (const part of group) {
      const item = part.lineItemRenderer;
      const label = group.length === 1 && item?.text?.accessibility?.accessibilityData?.label;
      second.push(label && index === groups.length - 2 ? { lineItemRenderer: { ...item, text: { simpleText: label, accessibility: item.text.accessibility } } } : part);
    }
  });
  meta.lines = [{ lineRenderer: { items: first } }, { lineRenderer: { items: second } }];
  return true;
}

// The spoken label reads better on a TV than the compact text ("10 hours ago" over "10h ago").
function partText(part) {
  const item = part?.lineItemRenderer;
  if (!item) return '';
  const text = item.text ?? item.badge?.metadataBadgeRenderer?.label;
  const label = item.text?.accessibility?.accessibilityData?.label;
  const value = String(label || textOf(text)).replace(/\u00a0/g, ' ').trim();
  return value && !SEPARATOR.test(value) ? value : '';
}

// How much of the video was watched, 0-100.
export function watchedShare(item) {
  const resume = arr(item?.tileRenderer?.header?.tileHeaderRenderer?.thumbnailOverlays)
    .map((o) => o?.thumbnailOverlayResumePlaybackRenderer).find(Boolean);
  const bar = arr(item?.lockupViewModel?.contentImage?.thumbnailViewModel?.overlays)
    .map((o) => o?.thumbnailBottomOverlayViewModel?.progressBar?.thumbnailOverlayProgressBarViewModel).find(Boolean);
  const percent = Number(resume?.percentDurationWatched ?? bar?.startPercent);
  return percent > 0 ? Math.min(100, percent) : 0;
}

// The description panel opens with three figures: likes, views, date. The owner wants no like counts anywhere, and the
// likes always come first; with likes hidden by the channel there are only two, and nothing is removed.
export function removeLikeCount(r) {
  let removed = false;
  for (const panel of arr(r?.engagementPanels)) {
    for (const item of arr(panel?.engagementPanelSectionListRenderer?.content?.structuredDescriptionContentRenderer?.items)) {
      const header = item?.videoDescriptionHeaderRenderer;
      if (Array.isArray(header?.factoid) && header.factoid.length === 3) {
        header.factoid = header.factoid.slice(1);
        removed = true;
      }
    }
  }
  return removed;
}

// What the hero above the grid shows for one tile.
export function heroInfo(item) {
  const tile = item?.tileRenderer;
  const id = videoIdOf(item);
  if (!id) return null;
  if (tile) {
    const meta = tile.metadata?.tileMetadataRenderer;
    // Lines come in two shapes: one line per fact ("Channel" / "7.5M views", "•", "10 hours ago"), or everything
    // on one line ("Channel", " ", icon, "7.5M", " ", "10h ago"). Either way: first part is the channel.
    const lines = arr(meta?.lines).map((line) => arr(line?.lineRenderer?.items).map(partText).filter(Boolean)).filter((parts) => parts.length);
    const parts = lines.length === 1 ? lines[0] : lines.map((p) => p.join(' · '));
    const channel = parts[0] || '';
    const details = parts.slice(1).join(' · ');
    const overlays = arr(tile.header?.tileHeaderRenderer?.thumbnailOverlays);
    const status = overlays.map((o) => o?.thumbnailOverlayTimeStatusRenderer).find(Boolean);
    return {
      id,
      command: tile.onSelectCommand || null,
      title: textOf(meta?.title),
      channel,
      details,
      live: status?.style === 'LIVE',
      duration: status && status.style !== 'LIVE' ? textOf(status.text) : '',
      watched: watchedShare(item),
    };
  }
  const lockup = item.lockupViewModel;
  const rows = arr(lockup?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows);
  const rowText = rows.map((row) => arr(row?.metadataParts).map((part) => textOf(part?.text)).filter(Boolean).join(' · ')).filter(Boolean);
  const badges = [];
  for (const overlay of arr(lockup?.contentImage?.thumbnailViewModel?.overlays)) {
    for (const badge of arr(overlay?.thumbnailBottomOverlayViewModel?.badges)) badges.push(textOf(badge?.thumbnailBadgeViewModel?.text));
  }
  const { live } = readTimeBadge(item);
  return {
    id,
    command: lockup?.rendererContext?.commandContext?.onTap?.innertubeCommand || null,
    title: textOf(lockup?.metadata?.lockupMetadataViewModel?.title),
    channel: rowText[0] || '',
    details: rowText.slice(1).join(' · '),
    live,
    duration: live ? '' : (badges.find((b) => /^\d{1,2}(:\d{2}){1,2}$/.test(b.trim())) || ''),
    watched: watchedShare(item),
  };
}

// A short, readable description for the hero: the first lines of the video description, without links, hashtags or
// promotion lines, cut on a word.
const PROMO = /\bp\.?\s?o\.?\s?box\b|\bmerch\b|\bdiscount\b|\buse code\b|\bsponsored by\b|\b(like and|please|don'?t forget to) subscribe\b/i;

export function shortDescription(text, max = 170) {
  const lines = String(text || '').split('\n').map((l) => l.trim());
  const kept = [];
  for (const line of lines) {
    if (!line) { if (kept.length) break; continue; }
    if (/https?:\/\/|www\.|@\w|^#|^[-–—=_*•]{2,}|:$/i.test(line) || PROMO.test(line)) { if (kept.length) break; continue; }
    kept.push(line);
    if (kept.join(' ').length >= max) break;
  }
  let out = kept.join(' ').replace(/\s+/g, ' ').trim();
  if (out.length > max) {
    out = out.slice(0, max);
    const cut = out.lastIndexOf(' ');
    out = (cut > max * 0.6 ? out.slice(0, cut) : out).replace(/[\s,;:.-]+$/, '') + '…';
  }
  return out;
}

// Many descriptions open with the title, or are nothing else; under the title that is noise.
export function descriptionUnder(title, description) {
  const plain = (s) => String(s || '').toLowerCase().replace(/[\s.,!?"'…:;()[\]|/*-]+/g, ' ').trim();
  const text = String(description || '');
  return plain(text) && plain(title).indexOf(plain(text.replace(/…$/, ''))) === 0 ? '' : text;
}

function findKey(obj, key, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 12) return null;
  if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
  for (const k in obj) {
    const found = findKey(obj[k], key, depth + 1);
    if (found) return found;
  }
  return null;
}

// What the hero and the player need from a /next response: the channel (avatar, name, subscribers, where it leads),
// a short description and the number of comments. Never the like count.
export function parseWatchNext(r) {
  if (!r || typeof r !== 'object') return null;
  const owner = findKey(r.contents, 'videoOwnerRenderer') || findKey(r.engagementPanels, 'videoOwnerRenderer');
  const thumbs = arr(owner?.thumbnail?.thumbnails);
  const avatar = (thumbs.find((t) => t && t.width >= 88) || thumbs[thumbs.length - 1] || {}).url || '';
  const body = findKey(r.engagementPanels, 'descriptionBodyText');
  const comments = findKey(r.engagementPanels, 'commentsEntryPointRenderer');
  const endpoint = owner?.navigationEndpoint?.browseEndpoint ? owner.navigationEndpoint : null;
  const out = {
    channel: textOf(owner?.title),
    avatar,
    subscribers: textOf(owner?.subscriberCountText),
    channelEndpoint: endpoint,
    channelId: endpoint ? endpoint.browseEndpoint.browseId : '',
    description: shortDescription(textOf(body)),
    comments: textOf(comments?.commentCount),
  };
  return out.channel || out.description || out.avatar ? out : null;
}

// The whole description text of a /next response, and the video it belongs to.
export function descriptionOf(r) {
  const id = r?.currentVideoEndpoint?.watchEndpoint?.videoId;
  return id ? { id, text: textOf(findKey(r.engagementPanels, 'descriptionBodyText')) } : null;
}

// The text YouTube puts on the subscribe button while the viewer is not subscribed ("Subscribe", in their language).
// The player marks that button with the accent only while it shows this text, so it follows a change made while watching.
export function unsubscribedLabelOf(r) {
  const button = findKey(r && r.contents, 'subscribeButtonRenderer');
  if (!button || button.enabled === false) return '';
  return textOf(button.unsubscribedButtonText) || (!button.subscribed ? textOf(button.buttonText) : '');
}

// Big still for the hero. maxresdefault is missing for some videos, so the hero falls back to hqdefault.
export function heroImage(id, size = 'maxresdefault') {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${size}.jpg`;
}

// Turns a home browse response into the grid. Returns the grid's videos, or null when the page is left alone.
export function homeToGrid(r) {
  const surface = r?.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer;
  const list = surface?.content?.sectionListRenderer;
  if (!list?.contents) return null;
  const items = collectVideos(list.contents);
  if (items.length < MIN_GRID_ITEMS) return null;
  const grid = { items };
  if (Array.isArray(list.continuations) && list.continuations.length) grid.continuations = list.continuations;
  if (list.trackingParams) grid.trackingParams = list.trackingParams;
  surface.content = { gridRenderer: grid };
  // The page title ("Home") would sit between the hero and the grid.
  delete surface.header;
  return items;
}

// "Load more" on the home grid comes back as more shelves; give the grid the videos it expects.
export function continuationToGrid(r, seen) {
  const more = r?.continuationContents?.sectionListContinuation;
  if (!more) return null;
  // The grid draws both tileRenderer and lockupViewModel items (checked in the live app).
  const items = collectVideos(more.contents, seen);
  const grid = { items };
  if (Array.isArray(more.continuations) && more.continuations.length) grid.continuations = more.continuations;
  if (more.trackingParams) grid.trackingParams = more.trackingParams;
  r.continuationContents = { gridContinuation: grid };
  return items;
}

// Position of a grid cell from its inline transforms ("translateX(29.5rem)", row "translateY(22.25rem)").
export function cellIndex(column, row, columns = GRID_COLUMNS) {
  if (!(column >= 0) || !(row >= 0)) return -1;
  return row * columns + column;
}

export function remOf(transform) {
  const match = /translate[XY]\((-?[\d.]+)rem\)/.exec(String(transform || ''));
  return match ? Number(match[1]) : null;
}

// The next arrow key that brings the focus from grid cell `from` to `to` (-1: above the grid), or 0 when it is there.
export function stepKey(from, to, columns = GRID_COLUMNS) {
  if (from === to) return 0;
  if (from < 0) return 40;
  const row = Math.floor(from / columns);
  const target = Math.floor(to / columns);
  if (row !== target) return row < target ? 40 : 38;
  return from < to ? 39 : 37;
}
